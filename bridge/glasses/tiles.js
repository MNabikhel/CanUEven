// A painted screen on the glasses. They take pictures of 288 x 144 dots at most, four on a page, one
// after the other. The lowest 32 dots of the display are a line of text (what the touches do), so the
// lower two pictures are less high. Only what changed is sent, with two dots in a byte: half as much
// to send, and in the simulator the whole screen is there in 29 ms instead of 53.
import { paint, toGrey, WIDTH, HEIGHT } from './paint.js';
import { gray4 } from './raster.js';

export const TILES = [[0, 0, 144], [288, 0, 144], [0, 144, 112], [288, 144, 112]].map(([x, y, h], i) => ({ x, y, w: 288, h, id: 11 + i, name: `tile${i + 1}` }));
export const imageObject = (places = TILES) => places.map((t) => ({ xPosition: t.x, yPosition: t.y, width: t.w, height: t.h, containerID: t.id, containerName: t.name }));

/** places: other pictures than these four. canvas(): a 2d context of 576 x 288. update({ containerID, containerName, imageData }): resolves to whether the glasses took it. */
export function makeTiles({ canvas, update, places = TILES }) {
  let on = places.map(() => null), c = null;                // what each picture on the glasses shows; null: nothing yet, which is black
  return {
    /** The page on the glasses was made anew: its pictures are empty. */
    blank() { on = places.map(() => null); },
    /** 'done', 'stopped' (something newer waits), or 'failed'. The one that changed most goes first. */
    async send(shapes, stop = () => false) {
      c ??= canvas();
      paint(c, shapes);
      const changed = places.map((t, i) => {
        const now = toGrey(c, t.x, t.y, t.w, t.h), was = on[i];
        let far = 0;
        for (let k = 0; k < now.length; k++) { now[k] >>= 4; far += Math.abs(now[k] - (was ? was[k] : 0)); }    // the glasses know 16 steps
        return { t, i, now, far };
      }).filter((x) => x.far).sort((a, b) => b.far - a.far);
      for (const { t, i, now } of changed) {
        if (stop()) return 'stopped';
        if (!await update({ containerID: t.id, containerName: t.name, imageData: gray4({ w: t.w, h: t.h, light: now }) })) { on[i] = null; return 'failed'; }
        on[i] = now;
      }
      return 'done';
    },
  };
}
export { WIDTH, HEIGHT };
