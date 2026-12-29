// "When can we meet?": the free times that features/connect-slots.mjs found, three at a time, each
// with a bar of that day's hours. Large, because the wearer reads them out while looking at somebody.
// The computer sends finished words; no title of a meeting is among them.
import { keys } from './menu.js';
import { cutsShort } from './pick.js';
import { cut, pixelsOf, LINE_WIDTH, LINE_PIXELS, LINES, PASS } from './text.js';

const BACK_MS = 5 * 60000;                 // as long as "not on Friday" is about them
const ROWS = 3, NOW = 15, QUIET = 4, EMPTY = 1;                            // light: what counts, what supports it, the empty part of a bar
const LEFT = 16, RIGHT = 560, WIDE = 544, BAR = [400, 556], THICK = 8;

/** One bar: the day's hours, what is taken in them, and the time that is offered. */
function bar(slot, y, chosen) {
  const [from, to] = slot.window, x = (minute) => BAR[0] + ((Math.min(to, Math.max(from, minute)) - from) / (to - from)) * (BAR[1] - BAR[0]);
  const part = ([a, b], light, thick) => ({ box: [x(a), y - thick / 2, Math.max(3, x(b) - x(a)), thick], fill: light, round: Math.min(4, thick / 2) });
  return [part([from, to], EMPTY, THICK), ...slot.busy.map((b) => part(b, QUIET, THICK)), part(slot.at, chosen ? NOW : 9, chosen ? 16 : THICK)];
}
export function slotShapes({ slots, at, title, big, under, notes }) {
  if (!slots.length) {
    const long = pixelsOf(notes ?? '') > 1.6 * LINE_PIXELS;                // more than two lines of notes: the rest moves up
    return [{ text: big, at: [LEFT, long ? 68 : 84], size: 36, bold: true, light: NOW, room: WIDE, lines: long ? 2 : 3 }, ...(under ? [{ text: under, at: [LEFT, long ? 144 : 172], size: 24, light: NOW, room: WIDE, lines: 2 }] : []), ...(notes ? [{ text: notes, at: [LEFT, long ? 210 : 226], size: 20, light: 9, room: WIDE, lines: long ? 3 : 2 }] : [])];
  }
  const first = Math.floor(at / ROWS) * ROWS, rows = slots.slice(first, first + ROWS), chosen = slots[at];
  return [
    { text: title, at: [LEFT, 22], size: 24, light: QUIET, room: slots.length > 1 ? 480 : WIDE }, ...(slots.length > 1 ? [{ text: `${at + 1}/${slots.length}`, at: [RIGHT, 22], size: 24, light: QUIET, align: 'right' }] : []),
    ...rows.flatMap((s, i) => {
      const y = 66 + i * 52, on = s === chosen;
      return [{ text: `${s.day} ${s.time}`, at: [LEFT, y], size: 36, bold: on, light: on ? NOW : 9, room: 376 }, ...bar(s, y, on)];
    }),
    { text: chosen.about, at: [LEFT, 212], size: 20, light: NOW, room: WIDE },
    ...(notes ? [{ text: notes, at: [LEFT, 238], size: 20, light: 9, room: WIDE }] : []),
  ];
}

export default {
  kind: 'slots',
  create({ open, now = Date.now }) {
    let it = null, until = 0;              // until: the times come back after a question for so long. it: { lang, title, slots, at, big, under, notes }
    const view = () => ({ ...it, title: it.slots[it.at]?.title ?? '' });
    const bottom = () => (it.at < it.slots.length - 1 ? keys(it.lang, 'talk', 'move') : keys(it.lang, 'talk', 'close'));
    const lines = () => {
      if (!it.slots.length) return [it.big, it.under, it.notes].filter(Boolean);
      const first = Math.floor(it.at / ROWS) * ROWS;
      return [cut(`${view().title}${it.slots.length > 1 ? `   ${it.at + 1}/${it.slots.length}` : ''}`, LINE_WIDTH), '', ...it.slots.slice(first, first + ROWS).map((s, i) => `${first + i === it.at ? '> ' : '   '}${s.day} ${s.time}`), '', cut(it.slots[it.at].about, LINE_WIDTH), ...(it.notes ? [cut(it.notes, LINE_WIDTH)] : [])];
    };
    return {
      take(tool) { it = { lang: tool.lang ?? 'en', slots: Array.isArray(tool.slots) ? tool.slots : [], at: 0, big: tool.big ?? '', under: tool.under ?? '', notes: tool.notes ?? '' }; until = now() + BACK_MS; return open(); },
      screen: () => { const all = lines(); return [...all, ...(all.length < LINES - 1 ? [''] : []), bottom()].join('\n'); },
      picture() {
        const shapes = slotShapes(view());
        // why there is no free time, and what was not looked at, are never cut short
        return !it.slots.length && cutsShort(shapes) ? null : { shapes, bottom: bottom(), words: [...lines(), bottom()].join('\n') };
      },
      words: () => (it.slots.length ? [it.slots[it.at].title, ...it.slots.slice(Math.floor(it.at / ROWS) * ROWS).slice(0, ROWS).map((s) => `${s.day} ${s.time}`), it.slots[it.at].about, it.notes].filter(Boolean).join('. ') : lines().join(' ')),
      tap: () => PASS,
      up() { it.at = Math.max(0, it.at - 1); },
      down() { it.at = Math.min(it.slots.length - 1, Math.max(0, it.at + 1)); },
      comesBack: () => Boolean(it?.slots.length) && now() < until,       // "book it", and the times are needed once more
      close() { it = null; },
      forget() { it = null; },
    };
  },
};
