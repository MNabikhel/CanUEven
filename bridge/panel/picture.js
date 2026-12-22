// A drawn screen of an app (glasses/paint.js) on the computer: on Try it and as a preview on Apps, in the colour of
// the glasses, with the line of touches where the glasses have it.
import { paint, WIDTH, HEIGHT } from '../glasses/paint.js';

/** Paints { shapes, bottom } on a canvas and answers whether that worked. */
export function paintOn(canvas, { shapes, bottom = '' }) {
  try {
    canvas.width = WIDTH; canvas.height = HEIGHT;
    const c = canvas.getContext('2d');
    paint(c, [...shapes, { text: bottom, at: [6, 271], size: 20, light: 11, room: WIDTH - 12 }]);
    c.globalCompositeOperation = 'multiply';                                // grey becomes the green of the glasses
    c.fillStyle = getComputedStyle(canvas).color; c.fillRect(0, 0, WIDTH, HEIGHT);
    c.globalCompositeOperation = 'source-over';
    return true;
  } catch { return false; }
}
