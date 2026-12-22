// The tools on the glasses. The computer recognises what was asked for and sends { kind, ... }
// (features/); the tool of that kind, a file of its own in this folder with a line in TOOLS,
// decides what is drawn and what taps and swipes do. Everything is held in the page's memory:
// closing the app forgets it.
//
// A tool is { kind, create(page) }; create answers an object with
//   take(tool)        what the computer sent. Ends with open() (draw me) or tell(text) (only say
//                     something), and answers what that answers.
//   screen()          the lines to show now, at most LINES lines of LINE_WIDTH (text.js), or a string
//   tap() up() down() what a tap and the swipes do; the screen is drawn again after each. A tap that
//                     answers PASS belongs to the page: it asks a question. All may be left out.
//   close()           a double tap: the tool leaves the display (forget what should not stay), unless it
//                     answers STAY: then it is drawn again (a talk under way asks first)
//   away()            another screen took the display, or the app went to the background. Must stop
//                     anything the tool has switched on.
//   hushed()          the app went to the background and the microphone was switched off. A tool that
//                     answers STAY is still there when the app comes back; without this it is away()
//   typed(text)       a line typed on the phone while the tool is open, or covered by one that took over:
//                     true when the tool took it, 'wait' when it cannot yet (the line stays in the box).
//                     Anything else: it is asked as a question.
//   note()            one line for the first screen about what runs on behind it, or ''
//   tick()            called every second, open or not
// and may use, from page:
//   open() leave() tell(text) redraw()   show this tool; leave the display; say one thing; draw again
//   takeOver(before)  take the display for something that cannot wait, once it is free (not over the
//                     microphone or a question). Answers whether it did; before() runs just before drawing.
//   isOpen() now()    is this tool on the display; the time in milliseconds
//   get(name) post(name, body, limit)    the feature's own address on the computer ("do/name"); a body of
//                     bytes (Uint8Array) is sent as it is, anything else as JSON;
//                     limit: milliseconds to wait for the answer
//   ask(text)         asks a question as if it had been typed
//   hear(onSound) deaf()                 the microphone for as long as the tool is open: onSound gets
//                     pieces of 16 kHz 16-bit mono sound; hear answers whether it is on. Closing the
//                     tool or away() switches it off.
import timer from './timer.js';
import list from './list.js';
import quiz from './quiz.js';
import practice from './practice.js';
import cards from './cards.js';
import decide from './decide.js';
import { STAY } from './text.js';

const TOOLS = [timer, list, quiz, practice, cards, decide];
export const PASS = 'pass';

/** The tools of one page.
 *  draw(text): put this on the display. say(text): read it out (a screen reader on the phone).
 *  home(under): nothing is open any more: show the page's own screen, or the text a tool that
 *  took over had covered (under). current(): the text on the display now.
 *  free(): may a tool take the display by itself now? now(): the time in milliseconds.
 *  Anything else (get, post, ask, hear, deaf) is handed to the tools as it is. */
export function makeTools({ draw, say = () => {}, home = () => {}, current = () => '', free = () => true, now = Date.now, kinds = TOOLS, ...more }) {
  let open = '';                           // the kind of the tool on the display, or ''
  let last = '';                           // what was drawn last, so that nothing is drawn twice
  let covered = null;                      // what a tool that took over has covered: { which } or { text }
  const deaf = () => more.deaf?.();
  const show = () => {
    if (!open) return;
    const screen = tools[open].screen(), text = Array.isArray(screen) ? screen.join('\n') : screen;
    if (text !== last) { last = text; draw(text); }
  };
  const openUp = (which) => { if (open && open !== which) deaf(); open = which; last = ''; show(); say(last); return true; };
  /** Nothing more to show here: back to what was covered, or to the page's own screen. */
  const leave = () => {
    const back = covered;
    deaf(); open = ''; last = ''; covered = null;
    if (back?.which) openUp(back.which); else home(back?.text ?? '');
    return true;
  };
  const tools = Object.fromEntries(kinds.map(({ kind, create }) => [kind, create({
    ...more, now, leave, open: () => openUp(kind), isOpen: () => open === kind,
    redraw: () => { if (open === kind) show(); },
    tell(text) { if (open) deaf(); open = ''; last = ''; draw(text); say(text); return true; },
    takeOver(before = () => {}) {
      if (open !== kind && !free()) return false;
      if (open !== kind) covered = open ? { which: open } : { text: current() };
      before();
      return openUp(kind);
    },
  })]));
  const does = (what) => {
    if (!open) return false;
    const was = open;
    if (tools[open][what]?.() === PASS) return false;
    if (open === was) { show(); if (what === 'tap') say(last); }
    return true;
  };

  return {
    /** A tool from the computer. True when this page knows it and has shown it. */
    take(tool) { return Object.hasOwn(tools, tool?.kind ?? '') ? Boolean(tools[tool.kind].take(tool)) : false; },
    get open() { return open; },
    /** One line for each tool that runs on while something else is on the display, or ''. */
    get note() { return Object.entries(tools).filter(([kind]) => kind !== open).map(([, t]) => t.note?.() ?? '').filter(Boolean).join('\n'); },
    tap: () => does('tap'), up: () => does('up'), down: () => does('down'),
    /** A double tap: back to the page's own screen. */
    close() { if (!open) return false; if (tools[open].close?.() === STAY) { show(); say(last); return true; } return leave(); },
    /** The app went to the background: no tool keeps the microphone. */
    hush() { deaf(); if (open && tools[open].hushed?.() === STAY) show(); else this.away(); },
    /** The app is in front again: what is open is drawn once more. */
    again() { if (open) { last = ''; show(); } },
    /** Another screen has taken the display (a question, for example): nothing here is open. */
    away() { if (open) deaf(); open = ''; last = ''; covered = null; for (const t of Object.values(tools)) t.away?.(); },
    /** A line typed on the phone: true when a tool took it, 'wait' when it cannot yet, or false. */
    typed(text) {
      const took = (open && tools[open].typed?.(text)) || (covered?.which && tools[covered.which].typed?.(text)) || false;
      show();
      return took;
    },
    /** Called every second. */
    tick() { for (const t of Object.values(tools)) t.tick?.(); show(); },
  };
}
