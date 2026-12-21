// Puts drawn screens (draw.js) on the glasses, and takes them off again for ordinary text.
//
// The page the glasses hold at the start is one text over the whole display. A drawn screen is
// another page: that same text, empty and behind, which goes on taking the taps and swipes, with
// texts and images in front of it. Pages are changed as a whole; within one, only the texts and
// the pieces of a picture that differ are sent, one at a time.
import { gray4 } from './raster.js';

const LONGEST_MS = 6000;                   // a call the glasses have not answered by then has failed
const within = (call) => Promise.race([call, new Promise((r) => { setTimeout(() => r(false), LONGEST_MS); })]);
const MOST_W = 288, MOST_H = 144, MOST_IMAGES = 4;
/** The pieces of a picture that fit an image of the glasses. Widths stay even: two pixels share a byte. */
export function pieces({ x, y, w, h }) {
  const across = Math.ceil(w / MOST_W), down = Math.ceil(h / MOST_H), out = [];
  const wide = 2 * Math.ceil(w / across / 2), high = Math.ceil(h / down);
  for (let b = 0; b < down; b++) {
    for (let a = 0; a < across; a++) out.push({ x: x + a * wide, y: y + b * high, fromX: a * wide, fromY: b * high, w: Math.min(wide, w - a * wide), h: Math.min(high, h - b * high) });
  }
  return out;
}

/** bridge(): Even's bridge. page(content): the ordinary page with this text.
 *  text(content): changes the text of the ordinary page, and answers whether it worked. */
export function makeDisplay({ bridge, page, text }) {
  let layout = '';                         // the arrangement on the glasses now; '' is the ordinary page
  let shown = [], sent = [];               // the texts, and the bytes of each piece, on the glasses now
  let newest = 0, last = Promise.resolve();
  /** One after another. A drawing that something newer waits for stops between two images. */
  const inTurn = (job) => {
    const mine = ++newest, run = last.then(() => job(() => mine !== newest));
    last = within(run).catch(() => {});
    return run;
  };
  const names = (screen) => {
    const cut = screen.pictures.flatMap((p, n) => pieces(p).map((piece) => ({ ...piece, n })));
    return { texts: screen.texts.map((t, i) => ({ ...t, containerID: i + 2, containerName: `text${i + 1}` })),
      images: cut.map((p, i) => ({ ...p, containerID: 20 + i, containerName: `image${i + 1}` })) };
  };
  const box = ({ x, y, w, h, containerID, containerName }) => ({ xPosition: x, yPosition: y, width: w, height: h, containerID, containerName });

  async function draw(screen, stale) {
    if (stale()) return true;
    const { texts, images } = names(screen);
    if (images.length > MOST_IMAGES) return false;
    const now = JSON.stringify([...texts.map((t) => [box(t), Boolean(t.dim)]), ...images.map(box)]);
    if (now !== layout) {
      const plain = page(' ');
      const ok = await within(bridge().rebuildPageContainer({
        ...plain, containerTotalNum: plain.textObject.length + texts.length + images.length,
        textObject: [...plain.textObject, ...texts.map((t) => ({ ...box(t), content: t.text || ' ', isEventCapture: 0, ...(t.dim ? { textColor: 2 } : {}) }))],
        imageObject: images.map(box),
      }));
      if (!ok) return false;
      layout = now; shown = texts.map((t) => t.text); sent = [];
    }
    for (const [i, t] of texts.entries()) {
      if (t.text === shown[i]) continue;
      if (!await within(bridge().textContainerUpgrade({ containerID: t.containerID, containerName: t.containerName, content: t.text || ' ' }))) return false;
      shown[i] = t.text;
    }
    const drawn = [];
    for (const [i, p] of images.entries()) {
      if (stale()) return true;            // what is newer draws the rest
      const { key, draw: make } = screen.pictures[p.n];
      if (sent[i]?.key === key) continue;
      const bytes = gray4(drawn[p.n] ??= make(), p.fromX, p.fromY, p.w, p.h);
      if (!sent[i] || bytes.some((b, n) => b !== sent[i].bytes[n])) {
        const { containerID, containerName } = p;
        const got = await within(bridge().updateImageRawData({ containerID, containerName, imageData: bytes }));
        if (got !== 'success') return false;
      }
      sent[i] = { key, bytes };
    }
    return true;
  }
  /** Ordinary text over the whole display. */
  async function plain(content, stale = () => false) {
    if (!layout) return text(content);
    if (stale()) return true;
    const ok = await within(bridge().rebuildPageContainer(page(content)));
    if (ok) { layout = ''; shown = []; sent = []; }
    return ok;
  }
  return {
    text: (content) => inTurn((stale) => plain(content, stale)),
    /** A drawn screen. Where the glasses do not take the pictures, its words are shown instead. */
    drawing: (screen, words) => inTurn(async (stale) => await draw(screen, stale).catch(() => false) || plain(words)),
  };
}

/** The same screen on the phone, on a canvas of the display's own size. */
export function mirror(canvas, screen) {
  const pen = canvas.getContext?.('2d');
  if (!pen) return;
  canvas.width = 576; canvas.height = 288;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, 576, 288);
  pen.textBaseline = 'middle'; pen.font = '20px system-ui, sans-serif';
  for (const t of screen.texts) {
    pen.fillStyle = t.dim ? '#2a2' : '#3f3';
    t.text.split('\n').forEach((line, i) => pen.fillText(line, t.x, t.y + i * 27 + 14, t.w));
  }
  for (const p of screen.pictures) {
    const { w, h, light } = p.draw(), image = pen.createImageData(w, h);
    for (let i = 0; i < light.length; i++) { image.data[i * 4] = light[i] * 3; image.data[i * 4 + 1] = light[i] * 17; image.data[i * 4 + 2] = light[i] * 3; image.data[i * 4 + 3] = 255; }
    pen.putImageData(image, p.x, p.y);
  }
}
