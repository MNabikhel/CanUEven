// One screen of the glasses, painted: where every text box and drawing stands, and the painting itself. The one truth
// for the computer's page (panel/look.js) and for the checks (test/screens/frame.mjs and render.mjs), so that both show
// what draw() of app.html puts on the glasses.
//
// A frame is one of:
//   { text, full }                        a message or a tool's words (full: what drawTool passes; true when left out)
//   { text, picture: { shapes, bottom, lit } }      a painted screen over the whole display (the first screen, apps)
//   { text, voice: { shapes, main, tip, bottom } }  "Listening" and "Thinking"
//   { text, drawn: { texts, pictures } }            a tool's drawn screen (glasses/draw.js)
//   { card: { top, main, tip, bottom } }            an answer (card.js, cardScreen)
import { linesOf, ROOM_LINES } from '../glasses/card.js';
import { parted, pixelsOf, seen } from '../glasses/text.js';
import { VOICE, VOICE_TEXT } from '../glasses/voice.js';
import { paint, FONT, WIDTH, HEIGHT } from '../glasses/paint.js';
import { L } from '../glasses/lens.js';

const FULL_LINES = 10;
export const LINE = 27;                                       // from one line of text to the next
const box = (name, y, h, text, dim = false) => ({ name, x: L.left, y, w: 552, h, text: String(text ?? ''), dim });

export function layout(frame) {
  const out = { texts: [], paints: [], pictures: [] };
  if (frame.voice) {
    const { shapes, main = '', tip = '', bottom = '' } = frame.voice;
    out.texts.push({ ...box('main', VOICE_TEXT.yPosition, VOICE_TEXT.height, main) }, box('tip', 172, 30, tip, true), box('bottom', 256, 32, bottom, true));
    out.paints.push({ shapes, places: VOICE });
  } else if (frame.picture) {
    const { shapes, bottom = '', lit = false } = frame.picture;
    out.texts.push(box('bottom', 256, 32, bottom, !lit));
    out.paints.push({ shapes, places: [[0, 0, 288, 144], [288, 0, 288, 144], [0, 144, 288, 112], [288, 144, 288, 112]].map(([x, y, w, h]) => ({ x, y, w, h })) });
  } else if (frame.drawn) {
    out.texts.push(...frame.drawn.texts.map((t, i) => ({ name: `text${i + 1}`, x: t.x, y: t.y, w: t.w, h: t.h, text: t.text, dim: Boolean(t.dim), under: Boolean(t.under) })));
    out.pictures.push(...frame.drawn.pictures);
  } else {
    let { top = '', main = '', tip = '', bottom = '' } = frame.card ?? { main: frame.text };
    let full = frame.card ? false : frame.full ?? true;
    if (!full && linesOf(main).length > ROOM_LINES) full = true;
    const two = full ? parted(main) : null;
    if (two && linesOf(two.body).length < FULL_LINES) { full = 'tool'; main = two.body; bottom = two.foot; }
    if (full === 'tool') out.texts.push(box('main', 4, 250, main), box('bottom', 256, 32, bottom, true));
    else if (full) out.texts.push(box('main', 8, 272, main));
    else out.texts.push(box('top', 4, 30, top, true), box('main', 36, 216, main), box('tip', 224, 30, tip, true), box('bottom', 256, 32, bottom, true));
  }
  return out;
}

const EAST = /[\u2e80-\u9fff\uff00-\uffef]/;
/** The lines the display makes of the text in a box, by the widths of its own letters. */
export function linesIn({ text, w }) {
  const lines = [];
  for (const hard of text.split('\n')) {
    let line = '', wide = 0;
    for (const ch of hard) {
      const own = pixelsOf(ch);
      if (wide + own > w + 8 && line.trim()) {
        const cut = EAST.test(ch) ? -1 : line.lastIndexOf(' ');
        if (cut > 0) { lines.push(line.slice(0, cut)); line = line.slice(cut + 1); } else { lines.push(line); line = ''; }
        wide = pixelsOf(line);
      }
      line += ch; wide += own;
    }
    lines.push(line);
  }
  return lines;
}

const greyOf = (light) => `rgb(${light * 17},${light * 17},${light * 17})`;
/** Paints a layout in greys on a 2d context, sharp times as many dots as the display has. Answers what did not fit. spare(w, h):
 *  a second canvas. A picture lies over the texts, as on the glasses. */
export function paintLayout(pen, { texts, paints, pictures }, { sharp = 1, spare }) {
  const bad = [];
  pen.setTransform(sharp, 0, 0, sharp, 0, 0); pen.fillStyle = '#000'; pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.textBaseline = 'middle'; pen.textAlign = 'left'; pen.font = `20px ${FONT}`;
  for (const t of texts) {
    if (!t.text.trim()) continue;
    pen.fillStyle = greyOf(t.dim ? L.quiet : L.on);
    const lines = linesIn({ text: seen(t.text), w: t.w }), room = Math.max(1, Math.floor((t.h + 2) / LINE));
    if (lines.slice(room).some((x) => x.trim())) bad.push({ name: t.name, why: `${lines.length} lines in ${t.h}: ${t.text.slice(0, 60)}` });
    lines.slice(0, room).forEach((line, i) => {
      // each word begins where it does on the glasses, whatever letters this computer has
      let x = t.x;
      for (const word of line.match(/[\u2e80-\u9fff\uff00-\uffef]|\s+|[^\s\u2e80-\u9fff\uff00-\uffef]+/g) ?? []) {
        const wide = pixelsOf(word);
        if (word.trim()) pen.fillText(word, x, t.y + i * LINE + 14, wide);
        x += wide;
      }
      if (x > WIDTH + 2) bad.push({ name: t.name, why: `past the edge: ${line.slice(0, 60)}` });
    });
  }
  for (const { shapes, places } of paints) {
    const sheet = spare(WIDTH * sharp, HEIGHT * sharp);
    paint(sheet.getContext('2d', { willReadFrequently: true }), shapes);
    for (const { x, y, w, h } of places) pen.drawImage(sheet, x * sharp, y * sharp, w * sharp, h * sharp, x, y, w, h);
  }
  for (const p of pictures) {
    const { w, h, light } = p.draw(), sheet = spare(w, h), own = sheet.getContext('2d', { willReadFrequently: true }), image = own.createImageData(w, h);
    for (let i = 0; i < light.length; i++) { const v = light[i] * 17, at = i * 4; image.data[at] = image.data[at + 1] = image.data[at + 2] = v; image.data[at + 3] = 255; }
    own.putImageData(image, 0, 0);
    pen.drawImage(sheet, 0, 0, w, h, p.x, p.y, w, h);
  }
  return bad;
}
