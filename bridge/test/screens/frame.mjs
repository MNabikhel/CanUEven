// What stands on the glasses for one screen, the way draw() of app.html lays it out: the text boxes, what is painted,
// and the pictures. No canvas here, so the checks can use it too.
//
// A frame is one of:
//   { text, full }                        a message or a tool's words (full: what drawTool passes; true when left out)
//   { text, picture: { shapes, bottom, lit } }      a painted screen over the whole display (the first screen, apps)
//   { text, voice: { shapes, main, tip, bottom } }  "Listening" and "Thinking"
//   { text, drawn: { texts, pictures } }            a tool's drawn screen (glasses/draw.js)
//   { card: { top, main, tip, bottom } }            an answer (card.js, cardScreen)
import { linesOf, ROOM_LINES } from '../../glasses/card.js';
import { parted } from '../../glasses/text.js';
import { VOICE, VOICE_TEXT } from '../../glasses/voice.js';
import { pieces } from '../../glasses/display.js';
import { L } from '../../glasses/lens.js';

const FULL_LINES = 10;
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
export { pieces };
