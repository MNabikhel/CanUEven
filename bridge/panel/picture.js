// A drawn screen of an app (glasses/paint.js) on the computer: on Try it and as a preview on Apps, in the colour of
// the glasses, with the line of touches where the glasses have it.
import { paint, WIDTH, HEIGHT } from '../glasses/paint.js';

const SHARP = 2;                                              // twice the dots of the glasses: a screen shows it larger than they do
/** How bright a grey of 0 to 255 looks on the glasses. */
export const SEEN = Uint8ClampedArray.from({ length: 256 }, (_, v) => (v < 8.5 ? v * 10 : 85 + v * 21 / 17));

/** Paints { shapes, bottom } on a canvas and answers whether that worked. Small pictures pass no bottom line: it cannot be read there.
 *  asSeen: the steps of light as the glasses show them, for screens drawn with that in mind (glasses/voice.js, the pictures on Home). */
export function paintOn(canvas, { shapes, bottom = '' }, { asSeen = false } = {}) {
  try {
    canvas.width = WIDTH * SHARP; canvas.height = HEIGHT * SHARP;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    paint(c, [...shapes, ...(bottom ? [{ text: bottom, at: [6, 271], size: 20, light: 11, room: WIDTH - 12 }] : [])]);
    if (asSeen) {                                                           // even the faintest of their 16 steps is light, and stands well above black
      const all = c.getImageData(0, 0, canvas.width, canvas.height), dots = all.data;
      for (let i = 0; i < dots.length; i += 4) dots[i] = dots[i + 1] = dots[i + 2] = SEEN[dots[i]];
      c.putImageData(all, 0, 0);
    }
    c.globalCompositeOperation = 'multiply';                                // grey becomes the green of the glasses
    c.fillStyle = getComputedStyle(canvas).color; c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = 'source-over';
    return true;
  } catch { return false; }
}
