// Puts drawn screens (draw.js) on the glasses. The page itself puts ordinary text there.
//
// A drawn screen is a page of its own: the ordinary text over the whole display, empty and behind,
// which goes on taking the taps and swipes, with texts and images in front of it. Pages are changed as a whole; within one, only the texts and
// the pieces of a picture that differ are sent, one at a time: what is not seen is left out, and the large words go first.
import { gray4 } from './raster.js';
import { seen } from './text.js';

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

/** A text that lies wholly behind a picture is not seen: black hides it too. */
const covers = (p, t) => t.x >= p.x && t.y >= p.y && t.x + t.w <= p.x + p.w && t.y + t.h <= p.y + p.h;
const touches = (p, t) => t.x < p.x + p.w && p.x < t.x + t.w && t.y < p.y + p.h && p.y < t.y + t.h;

/** bridge(): Even's bridge. page(): the ordinary page, empty.
 *  The page of the app calls these one at a time, in the same queue as its ordinary text (draw in app.html). */
export function makePictures({ bridge, page, longestMs = 6000, restMs = 60000 }) {
  let layout = '';                         // the arrangement on the glasses now; '' is an ordinary page, or not known
  let said = '', shown = [], sent = [], laid = [];    // the words, the texts, and the bytes of each piece, on the glasses now; laid: where the texts were put when the page was made
  let wordsUntil = 0;                      // the glasses refused a picture: words until then, not a new page every second
  /** The next drawn screen is sent whole. What was said on the last one is not kept. */
  const forget = () => { layout = said = ''; shown = []; sent = []; laid = []; };
  /** What a call answers, or false when it has not answered in time. */
  const within = (call) => {
    let timer;
    const late = new Promise((r) => { timer = setTimeout(() => r(false), longestMs); });
    return Promise.race([call, late]).finally(() => clearTimeout(timer));
  };
  const names = (screen) => {
    const cut = screen.pictures.flatMap((p, n) => pieces(p).map((piece) => ({ ...piece, n })));
    return { texts: screen.texts.map((t, i) => ({ ...t, containerID: i + 10, containerName: `text${i + 1}` })),
      images: cut.map((p, i) => ({ ...p, containerID: 20 + i, containerName: `image${i + 1}` })) };
  };
  const box = ({ x, y, w, h, containerID, containerName }) => ({ xPosition: x, yPosition: y, width: w, height: h, containerID, containerName });

  async function draw(screen, stale) {
    const { texts, images } = names(screen), plain = page();
    if (images.length > MOST_IMAGES) return false;
    // How high a text behind a picture is makes no new page, which is empty at first: nobody sees that text once the picture is there
    const now = JSON.stringify([plain, screen.page ?? '', ...texts.map((t) => [t.under ? { ...box(t), height: 0 } : box(t), Boolean(t.dim)]), ...images.map(box)]);
    // the very same screen again: the app came back, and the glasses may have lost it
    const again = now === layout && String(screen.words) === said && images.every((p, i) => sent[i]?.key === screen.pictures[p.n].key);
    if (now !== layout || again) {
      layout = '';
      const ok = await within(bridge().rebuildPageContainer({
        ...plain, containerTotalNum: plain.textObject.length + texts.length + images.length,
        textObject: [...plain.textObject, ...texts.map((t) => ({ ...box(t), content: seen(t.text || ' '), isEventCapture: 0, ...(t.dim ? { textColor: 1 } : {}) }))],
        imageObject: images.map(box),
      }));
      if (!ok) return false;
      layout = now; laid = texts.map(({ x, y, w, h }) => ({ x, y, w, h })); shown = texts.map((t) => t.text); sent = [];
    }
    said = String(screen.words);
    const drawn = [];
    /** One piece of a picture. False: the glasses did not take it. */
    const send = async (p, i) => {
      const { key, draw: make } = screen.pictures[p.n];
      if (sent[i]?.key === key) return true;
      const bytes = gray4(drawn[p.n] ??= make(), p.fromX, p.fromY, p.w, p.h);
      // on a new page a picture is empty: a black piece changes nothing there, unless it has a text to hide
      const differs = sent[i] ? bytes.some((b, n) => b !== sent[i].bytes[n]) : bytes.some(Boolean) || laid.some((t) => touches(p, t));
      const { containerID, containerName } = p;
      if (differs && await within(bridge().updateImageRawData({ containerID, containerName, imageData: bytes })) !== 'success') return false;
      sent[i] = { key, bytes };
      return true;
    };
    // The same words large in a picture over a text: the picture goes first, and the text behind it, which nobody sees, not at all.
    const over = (t) => screen.pictures.findIndex((p, n) => covers(p, t) && images.every((piece, i) => piece.n !== n || sent[i]));
    const changed = texts.map((t, i) => ({ t, i, over: over(t) })).filter(({ t, i }) => t.text !== shown[i] && !t.under);
    for (const [i, p] of images.entries()) if (!stale() && changed.some((c) => c.over === p.n) && !await send(p, i)) return false;
    // the texts are sent also when something newer waits: one of them can say that the microphone is on
    for (const { t, i } of changed.filter((c) => c.over < 0)) {
      if (!await within(bridge().textContainerUpgrade({ containerID: t.containerID, containerName: t.containerName, content: seen(t.text || ' ') }))) return false;
      shown[i] = t.text;
    }
    for (const [i, p] of images.entries()) {
      if (stale()) return true;            // what is newer draws the rest
      if (!await send(p, i)) return false;
    }
    return true;
  }
  return {
    /** false for a minute after the glasses did not take a picture: show words then. */
    wanted: () => Date.now() >= wordsUntil,
    /** Puts a drawn screen on the glasses. False: they did not take it, and an ordinary page has to follow.
     *  stale(): something newer waits; the drawing then stops between two images and answers true. */
    async show(screen, stale = () => false) {
      if (stale()) return true;
      if (await draw(screen, stale).catch(() => false)) return true;
      forget(); wordsUntil = Date.now() + restMs;
      return false;
    },
    /** An ordinary page takes its place. */
    gone: forget,
  };
}

/** The same screen on the phone, on a canvas of the display's own size. */
export function mirrorDrawn(canvas, screen) {
  const pen = canvas.getContext?.('2d');
  if (!pen) return;
  canvas.width = 576; canvas.height = 288;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, 576, 288);
  pen.textBaseline = 'middle'; pen.font = '20px system-ui, sans-serif';
  for (const t of screen.texts) {
    pen.fillStyle = t.dim ? '#37ad65' : '#4df08c';
    t.text.split('\n').forEach((line, i) => pen.fillText(line, t.x, t.y + i * 27 + 14, t.w));
  }
  for (const p of screen.pictures) {
    const { w, h, light } = p.draw(), image = pen.createImageData(w, h);
    for (let i = 0; i < light.length; i++) {
      const glow = Math.sqrt(light[i] / 15);   // the faint levels are easier to see on the glasses than on a phone
      image.data.set([77 * glow, 240 * glow, 140 * glow, 255], i * 4);
    }
    pen.putImageData(image, p.x, p.y);
  }
}
