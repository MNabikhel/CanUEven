// The screens of the glasses on the computer, in the colour of the glasses: a whole screen on the display (paintFrame), and
// a drawn screen of an app (glasses/paint.js) as a small picture on Apps and Home (paintOn).
import { paint, WIDTH, HEIGHT } from '../glasses/paint.js';
import { layout, paintLayout } from './lens-paint.js';

const SHARP = 2;                                              // twice the dots of the glasses: a screen shows it larger than they do
/** How bright a grey of 0 to 255 looks on the glasses. */
export const SEEN = Uint8ClampedArray.from({ length: 256 }, (_, v) => (v < 8.5 ? v * 10 : 85 + v * 21 / 17));

/** The light as the glasses show it: even the faintest of their 16 steps is light, and stands well above black. */
function asTheySee(c, w, h) {
  const all = c.getImageData(0, 0, w, h), dots = all.data;
  for (let i = 0; i < dots.length; i += 4) if (dots[i]) dots[i] = dots[i + 1] = dots[i + 2] = SEEN[dots[i]];      // most of it is black
  c.putImageData(all, 0, 0);
}
/** Grey becomes the green of the glasses. */
function inGreen(c, canvas) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'multiply'; c.fillStyle = getComputedStyle(canvas).color; c.fillRect(0, 0, canvas.width, canvas.height);
  c.restore();
}

/** Paints { shapes, bottom } on a canvas and answers whether that worked. Small pictures pass no bottom line: it cannot be read there.
 *  asSeen: the steps of light as the glasses show them, for screens drawn with that in mind (glasses/voice.js, the pictures on Home). */
export function paintOn(canvas, { shapes, bottom = '' }, { asSeen = false } = {}) {
  try {
    canvas.width = WIDTH * SHARP; canvas.height = HEIGHT * SHARP;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    paint(c, [...shapes, ...(bottom ? [{ text: bottom, at: [6, 271], size: 20, light: 11, room: WIDTH - 12 }] : [])]);
    if (asSeen) asTheySee(c, canvas.width, canvas.height);
    inGreen(c, canvas);
    return true;
  } catch { return false; }
}

const sheets = [];                                            // two canvases nobody sees, used again: a timer paints every second
const sheet = (nth, width, height) => {
  const c = (sheets[nth] ??= document.createElement('canvas'));
  if (c.width !== width) c.width = width;
  if (c.height !== height) c.height = height;
  return c;
};
// Written from right to left, or with letters that join: they are set word by word here, and would come out wrong
const JOINED = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0fff\u1000-\u109f\u1780-\u17ff\ufb1d-\ufdff\ufe70-\ufeff]/;
/** Paints a whole screen of the glasses (a frame of lens-paint.js) as the glasses show it. Answers whether that worked:
 *  false also when its words do not fit, and then the words themselves are to be read. What was on the canvas stays until then. */
export function paintFrame(canvas, frame) {
  try {
    if (layout(frame).texts.some((t) => JOINED.test(t.text))) return false;
    const w = WIDTH * SHARP, h = HEIGHT * SHARP, c = sheet(0, w, h).getContext('2d', { willReadFrequently: true });
    if (paintLayout(c, layout(frame), { sharp: SHARP, spare: (...size) => sheet(1, ...size) }).length) return false;
    asTheySee(c, w, h);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const out = canvas.getContext('2d');
    out.drawImage(sheets[0], 0, 0); inGreen(out, canvas);
    return true;
  } catch { return false; }
}
