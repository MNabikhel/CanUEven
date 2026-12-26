// Draws a picture made of plain shapes: what an app for the glasses hands to g.draw, on a canvas of
// 576 x 288. It runs in the page on the phone, on "Try it" and in the checks, always the same way.
// The shapes are described in glassapps/api.md, "A drawn screen".
//
// Nothing in a picture is code: it is a list of objects with numbers and words. What is not known, not
// a number or far too much is left out, so a picture from an app can never stop the page.

import { SIGNS } from './signs.js';
import { NOT_FIRST, NOT_LAST, keepCompany } from './text.js';
export const WIDTH = 576, HEIGHT = 288;
export const MOST_SHAPES = 600, MOST_POINTS = 4000, MOST_DEEP = 6;
export const FONT = '"Noto Sans", "Segoe UI", system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

// A code or a password is read here and typed somewhere else, so no letter may look like another one. In the letters of many a phone
// l looks like I, and 4x40 is drawn as 4×40. With code: true a text is painted in letters of one width, each by itself in its own place.
const CODE_FONT = 'ui-monospace, Menlo, Consolas, "Roboto Mono", "DejaVu Sans Mono", monospace', CODE_STEP = 0.62;
export const codeWide = (text, size) => [...String(text)].length * CODE_STEP * size;

const num = (v, otherwise = 0, low = -5000, high = 5000) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : otherwise);
const nums = (v) => (Array.isArray(v) ? v.map((x) => num(x)) : []);
/** Brightness 0 (off, see-through) to 15 (brightest), as a grey. */
const grey = (level) => { const l = Math.round(num(level, 15, 0, 15) * 17); return `rgb(${l},${l},${l})`; };
const turn = (degrees) => ((num(degrees) - 90) * Math.PI) / 180;      // 0 is up, and it goes clockwise, as on a clock

/** How bright a grey of 0 to 255 looks on the glasses. */
export const SEEN = Uint8ClampedArray.from({ length: 256 }, (_, v) => (v < 8.5 ? v * 10 : 85 + v * 21 / 17));
/** The light as the glasses show it: even the faintest of their 16 steps is light, and stands well above black. */
export function asTheySee(c, w, h) {
  const all = c.getImageData(0, 0, w, h), dots = all.data;
  for (let i = 0; i < dots.length; i += 4) if (dots[i]) dots[i] = dots[i + 1] = dots[i + 2] = SEEN[dots[i]];      // most of it is black
  c.putImageData(all, 0, 0);
}

// Icons, on a square of 24 x 24, drawn with lines.
const ICONS = {
  heart: 'M12 20S3.5 14.8 3.5 8.9A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.5 2.4C20.5 14.8 12 20 12 20Z',
  star: 'M12 3l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 17l-5.7 3.2 1.4-6.3L2.9 9.6l6.4-.7Z',
  check: 'M4 12.5l5.2 5.2L20 7', cross: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15ZM10 20.5h4', clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM12 7v5l3.5 2',
  calendar: 'M4 6h16v14H4ZM4 10h16M8 3.5V7M16 3.5V7', person: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8ZM4.5 20.5a7.5 7.5 0 0 1 15 0',
  people: 'M9 11.5a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7ZM2.5 19.5a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 5.5',
  speech: 'M4 5h16v11H11l-4.5 4V16H4Z', pin: 'M12 21s-6.5-6.3-6.5-11a6.5 6.5 0 0 1 13 0c0 4.7-6.5 11-6.5 11ZM12 12.2a2.3 2.3 0 1 0 0-4.6a2.3 2.3 0 0 0 0 4.6Z',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8ZM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z', cloud: 'M7 18.5a4 4 0 0 1-.3-8a5.5 5.5 0 0 1 10.6-.9a4.5 4.5 0 0 1 .2 8.9Z',
  drop: 'M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5Z', flame: 'M12 3c.5 4 5.5 5.8 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5c.3 1.500 1 2.200 1.700 2.500C9.800 8.500 10.500 5 12 3Z',
  leaf: 'M5 19C4 10 9 4.500 20 4.500C20 15 14.500 20 7 17M5 20.500C7 14.500 10.500 11 15 9', bolt: 'M13 3L5 13.500h6L10 21l8-10.500h-6Z',
  music: 'M9 17.500V5.500l10-2v12M9 17.500a2.500 2.500 0 1 1-5 0a2.500 2.500 0 0 1 5 0ZM19 15.500a2.500 2.500 0 1 1-5 0a2.500 2.500 0 0 1 5 0Z',
  cup: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM16 9.500h2a2.200 2.200 0 0 1 0 4.500h-2M8 3v2.500M12 3v2.500', gift: 'M4 9h16v4H4ZM5.500 13v7.500h13V13M12 9v11.500M12 9C8 9 7 4 9.500 4S12 9 12 9ZM12 9c4 0 5-5 2.500-5S12 9 12 9Z',
  home: 'M4 11.500L12 4l8 7.500M6 10v10h12V10M10 20v-5.500h4V20', flag: 'M6 21V4M6 5h12l-3 4l3 4H6', play: 'M7 4.500v15l12.500-7.500Z', pause: 'M8 5v14M16 5v14',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  micOff: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6M4 3.500l16 17', list: 'M9 6h12M9 12h12M9 18h12M4 6h.500M4 12h.500M4 18h.500', pencil: 'M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19ZM14 6.500l3.500 3.500', lock: 'M6 11h12v9.500H6ZM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11',
  left: 'M14.500 5L7.500 12l7 7', right: 'M9.500 5l7 7l-7 7', up: 'M5 14.500L12 7.500l7 7', down: 'M5 9.500l7 7l7-7',
};
export const ICON_NAMES = Object.keys(ICONS);

function pathOf(points, { smooth, closed }) {
  const path = new Path2D(), p = [];
  for (let i = 0; i + 1 < points.length; i += 2) p.push([points[i], points[i + 1]]);
  if (p.length < 2) return path;
  if (!smooth || p.length < 3) { p.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); if (closed) path.closePath(); return path; }
  // a soft curve through every point
  const at = (i) => (closed ? p[(i + p.length) % p.length] : p[Math.min(p.length - 1, Math.max(0, i))]);
  path.moveTo(...p[0]);
  for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) path.closePath();
  return path;
}

/** Fills and outlines one path the way the shape asks for: fill, line (brightness), width, dash. */
function ink(c, path, s, scale = 1) {
  if (s.fill !== undefined) { c.fillStyle = grey(s.fill); c.fill(path); }
  if (s.line !== undefined || s.fill === undefined) {
    c.strokeStyle = grey(s.line ?? 15); c.lineWidth = num(s.width, 2, 0.5, 300) / scale; c.lineCap = s.blunt ? 'butt' : 'round'; c.lineJoin = 'round';
    c.setLineDash(nums(s.dash).slice(0, 6).map((v) => Math.max(0, v) / scale)); c.stroke(path); c.setLineDash([]);
  }
}

/** A text broken into lines. fits(line): is there room for it. */
export function linesThatFit(words, fits) {
  const rows = []; let line = [];
  const said = (pieces) => pieces.join('').trim();
  for (const piece of words.match(/[\u2e80-\u9fff\uff00-\uffef]|\s+|[^\s\u2e80-\u9fff\uff00-\uffef]+/g) ?? []) {
    if (said(line) && piece.trim() && !fits(said([...line, piece]))) {
      // what may not stand at the edge takes its neighbour along to the next line
      let cut = line.length;
      const from = (i) => said([...line.slice(i), piece]);
      while (cut > 0 && (NOT_FIRST.test(from(cut)) || NOT_LAST.test(said(line.slice(0, cut))))) cut--;
      if (!said(line.slice(0, cut))) cut = line.length;                    // nothing else to break at
      rows.push(line.slice(0, cut)); line = line.slice(cut);
    }
    line.push(piece);
  }
  if (said(line)) rows.push(line);
  return keepCompany(rows, fits).map(said);
}

/** A text with no room of its own that would run off the picture is given the room there is, so that it is made smaller
 *  or ends in "…" instead. 0: leave it. Only a text of several words that starts on the picture: a sign or a figure on
 *  its way out is meant to. wide: what it measures. */
export function fitted(s, wide) {
  const x = num(s.at?.[0]), most = s.align === 'center' ? 2 * Math.min(x, WIDTH - x) - 16 : s.align === 'right' ? x - 8 : WIDTH - x - 8;
  // one long figure too, when it is wider than the whole picture: nobody means both its ends to be off it
  return x >= 0 && x <= WIDTH && most >= 120 && wide > most + 16 && (/\S\s+\S|[\u3400-\u9fff]{4}/.test(String(s.text)) || (s.align === 'center' && wide > WIDTH)) ? most : 0;
}

/** Is the middle of this phone's zero empty, as in an O? Looked at once, on a canvas of its own. */
let plain; const middleOf = (c) => { const m = c.measureText('0'); return (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2; };
function plainZero() {
  if (plain === undefined) try {
    const c = Object.assign(document.createElement('canvas'), { width: 100, height: 100 }).getContext('2d', { willReadFrequently: true });
    c.font = `700 80px ${CODE_FONT}`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('0', 50, 50);
    plain = !c.getImageData(47, Math.round(50 + middleOf(c)) - 3, 6, 6).data.some((v) => v > 60);
  } catch { plain = false; }
  return plain;
}
function code(c, s, x, y, size, dotted) {
  const step = codeWide('0', size), all = [...String(s.text).slice(0, 400)], from = (x || 0) - (s.align === 'right' ? step * all.length : 0);
  c.font = `${s.bold ? 700 : 500} ${size}px ${CODE_FONT}`; c.fillStyle = grey(s.light); c.textBaseline = 'middle'; c.textAlign = 'center';
  all.forEach((ch, i) => {
    const at = from + (i + 0.5) * step; c.fillText(ch, at, y || 0);
    if (ch === '0' && dotted) { c.beginPath(); c.arc(at, (y || 0) + middleOf(c), Math.max(1.3, size * 0.065), 0, 2 * Math.PI); c.fill(); }
  });
}

const KINDS = {
  box(c, s) { const [x, y, w, h] = nums(s.box); const p = new Path2D(); p.roundRect(x, y, Math.max(0, w || 0), Math.max(0, h || 0), num(s.round, 0, 0, 300)); ink(c, p, s); },
  circle(c, s) { const [x, y, r] = nums(s.circle); const p = new Path2D(); p.arc(x, y, Math.max(0, r || 0), 0, 2 * Math.PI); ink(c, p, s); },
  /** part of a ring, from one angle to another; with fill it is a slice of a pie */
  arc(c, s) {
    const [x, y, r, from, to] = nums(s.arc); if (!(to > from)) return;
    const p = new Path2D(), all = to - from >= 360; if (s.fill !== undefined && !all) p.moveTo(x, y);
    p.arc(x, y, Math.max(0, r || 0), turn(from), all ? turn(from) + 2 * Math.PI : turn(to)); if (s.fill !== undefined) p.closePath(); ink(c, p, s);
  },
  line_(c, s) { ink(c, pathOf(nums(s.path), s), { ...s, fill: undefined }); },
  area(c, s) { ink(c, pathOf(nums(s.area), { smooth: s.smooth, closed: true }), { fill: s.line === undefined ? 15 : undefined, ...s }); },
  text(c, s, zero) {
    const [x, y] = nums(s.at), size = num(s.size, 24, 8, 300), words = String(s.text).slice(0, 400);
    if (s.code) { code(c, s, x, y, size, zero()); return; }
    c.font = `${s.bold ? 700 : s.thin ? 300 : 500} ${size}px ${FONT}`; c.fillStyle = grey(s.light); c.textBaseline = 'middle'; c.textAlign = ['left', 'center', 'right'].includes(s.align) ? s.align : 'left';
    // the most it may be wide: broken into lines, or made narrower. Within a group the place is not the picture's
    const as = num(s.room, 0, 0, 2000) ? null : c.getTransform?.();
    const room = num(s.room, 0, 0, 2000) || (as && as.b === 0 && as.e === 0 ? fitted(s, c.measureText(words).width) : 0);
    if (!room) { c.fillText(words, x || 0, y || 0); return; }
    // a figure that was given its room here: smaller, all of it, never "98765…"
    if (!num(s.room, 0, 0, 2000) && /^[\d.,:+%-]+$/.test(words)) { c.font = c.font.replace(/[\d.]+px/, `${Math.floor((size * room) / c.measureText(words).width)}px`); c.fillText(words, x || 0, y || 0); return; }
    const most = Math.round(num(s.lines, 1, 1, 12)); let own = size, lines = linesThatFit(words, (t) => c.measureText(t).width <= room);
    // a little smaller rather than cut: a name nobody could foresee ("Printer cartridges black") is then read in full
    while (lines.length > most && own * 0.93 >= Math.max(18, size * 0.74)) { own *= 0.93; c.font = c.font.replace(/[\d.]+px/, `${own}px`); lines = linesThatFit(words, (t) => c.measureText(t).width <= room); }
    const shown = lines.slice(0, most), high = own * 1.22;
    if (lines.length > most) shown[most - 1] = `${shown[most - 1].replace(/[\s,.;:]+$/, '')}…`;
    shown.forEach((l, i) => c.fillText(l, x || 0, (y || 0) + (i - (shown.length - 1) / 2) * high, room));
  },
  icon(c, s) {
    const sign = Object.hasOwn(ICONS, s.icon) ? ICONS[s.icon] : Object.hasOwn(SIGNS, s.icon) ? SIGNS[s.icon] : ''; if (!sign) return;   // signs.js: for shape.js
    const [x, y] = nums(s.at), size = num(s.size, 24, 8, 300), k = size / 24;
    c.save(); c.translate((x || 0) - size / 2, (y || 0) - size / 2); c.scale(k, k); ink(c, new Path2D(sign), { line: s.light ?? 15, ...s, width: num(s.width, Math.max(2, size / 14)) }, k); c.restore();
  },
};

/** Paints a picture (a list of shapes) on a 2d context of 576 x 288, on black. */
export function paint(c, shapes, { plainZero: zero = plainZero } = {}) {
  c.save(); const sharp = c.canvas?.width / WIDTH || 1; c.setTransform(sharp, 0, 0, sharp, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, WIDTH, HEIGHT);
  let shapesLeft = MOST_SHAPES, pointsLeft = MOST_POINTS;
  const all = (list, deep) => {
    if (!Array.isArray(list) || deep > MOST_DEEP) return;
    for (const s of list) {
      if (!s || typeof s !== 'object' || shapesLeft-- <= 0) continue;
      if (Array.isArray(s.group)) {                                   // shapes that move, turn and grow together
        const [x, y] = nums(s.at); c.save(); c.translate(x || 0, y || 0); c.rotate((num(s.turn) * Math.PI) / 180); const k = num(s.scale, 1, 0.01, 50); c.scale(k, k); all(s.group, deep + 1); c.restore(); continue;
      }
      const kind = s.path ? 'line_' : ['box', 'circle', 'arc', 'area', 'text', 'icon'].find((k) => s[k] !== undefined);
      const points = s.path ?? s.area; if (points && (pointsLeft -= points.length / 2) < 0) continue;
      if (kind) try { KINDS[kind](c, s, zero); } catch { /* this one is left out */ }
    }
  };
  all(shapes, 0); c.restore();
}

/** The canvas as brightness, one byte (0 to 255) for each dot, row by row. */
export function toGrey(c, x = 0, y = 0, w = WIDTH, h = HEIGHT) {
  const d = c.getImageData(x, y, w, h).data, out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4];
  return out;
}
