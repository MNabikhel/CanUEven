// The one place for how the glasses' display looks: 576 x 288 dots, one colour in steps of light. Every
// number a screen of CanUEven needs stands here, and scenes.test.mjs refuses a screen with any other.
// Shapes are those of paint.js. glassapps/api.md names the same numbers for the apps.
export const L = {
  left: 16, mark: 64, sign: 128, ring: 232, right: 560, wide: 544,      // columns: the left edge of everything, words after a small mark, beside a sign, beside the large ring; the right edge
  top: 18, row: 88, middle: 138, last: 250, foot: 256,                  // rows: the middle of the top line, of a sign, of the large ring; nothing painted below last; the line with the touches
  size: { timer: 120, hero: 96, number: 60, title: 36, text: 24, small: 20 },
  icon: { mark: 24, sign: 44, ring: 88 }, ink: { hero: 3, timer: 5 },     // icons; how far large digits begin left of the edge, so that what is seen begins on it
  on: 15, quiet: 4, track: 1,             // light: what counts now, supporting words, the empty part of a ring or a bar (never words). Seen in Even's simulator, docs/glasses.md
  strip: { y: 200, high: 24, mark: 181, house: 24, under: 232, line: 156 },   // the day on the first screen (day.js): the middle of the blocks, how high they are, the marks over them, the house, the hours under them, the line of words above
  line: 3, share: 8, bell: 6,             // widths: outlines and icons; what shows how far something is; the one large icon, in the ring of an alarm
};
const Z = L.size;
export const T = (text, x, y, size = Z.text, more = {}) => ({ text: String(text), at: [x, y], size, bold: size >= Z.title, light: L.on, ...more });
export const quiet = (text, x, y, size = Z.text, more = {}) => T(text, x, y, size, { light: L.quiet, ...more });
/** From one line of words to the next, as paint.js sets them. */
export const lineOf = (size) => size * 1.22;

export const MARK = 28;                   // the middle of a small mark
export const RING = { x: 108, y: L.middle, r: 88 }, SIGN = { x: 60, y: L.row, r: 40 };
/** How much is left, or done, from the top clockwise. Large for time, small (SIGN) beside a title. */
export function ring(share, { x, y, r } = RING, lit = true) {
  const part = Math.max(0, Math.min(1, share)), line = lit ? L.on : L.quiet;
  return [{ circle: [x, y, r], line: L.track, width: L.share }, ...(part >= 1 ? [{ circle: [x, y, r], line, width: L.share }] : part ? [{ arc: [x, y, r, 0, Math.round(3600 * part) / 10], line, width: L.share }] : [])];
}
/** An icon in a thin ring. lit: is it on, as a microphone is; light: another light for the icon alone. */
export const sign = (icon, lit = true, light = lit ? L.on : L.quiet, { x, y, r } = SIGN) => [{ circle: [x, y, r], line: lit ? L.on : L.quiet, width: L.line }, { icon, at: [x, y], size: L.icon.sign, width: L.line, light }];
/** A bar with round ends, in whole steps of 2 dots: a smaller change is not worth sending. */
export function bar(share, y, { x = L.left, wide = L.wide, lit = true } = {}) {
  const from = x + L.share / 2, room = wide - L.share, long = 2 * Math.round((room * Math.max(0, Math.min(1, share))) / 2);
  return [{ path: [from, y, from + room, y], line: L.track, width: L.share }, ...(share > 0 ? [{ path: [from, y, from + Math.max(1, long), y], line: lit ? L.on : L.quiet, width: L.share }] : [])];
}
/** The small mark before a line: a ring to tick, a tick, or a full dot for the chosen one. */
export const mark = (y, { done = false, full = false, lit = false } = {}) => (done ? { icon: 'check', at: [MARK, y], size: L.icon.mark, width: L.line, light: lit ? L.on : L.quiet }
  : { circle: [MARK, y, 8], line: lit ? L.on : L.quiet, width: L.line, ...(full ? { fill: lit ? L.on : L.quiet } : {}) });
