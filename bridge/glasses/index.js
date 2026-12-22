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
//   close()           a double tap: the tool leaves the display (forget what should not stay). One that
//                     answers STAY has something to say first: it is drawn again, and stays.
//   away()            another screen took the display, or the app went to the background. Must stop
//                     anything the tool has switched on.
//   rest()            the app went to the background (the phone locked, the glasses' own menu). A tool
//                     that has it switches off what it has switched on and stays; others get away().
//   typed(text, side) a sentence typed on the phone while the tool is open, for a tool that wants it
//                     instead of a question. Answers whether it was taken.
//   hold() letGo()    holding the touchpad and letting go, for a tool that listens. Without them a hold
//                     asks a question, which closes the tool.
//   talk()            the phone's Talk button, for the same tool: never more than starting and ending a turn
//   listens()         would a tap switch the microphone on now?
//   untap()           Even's own menu opens with a tap and then a hold: the tap just made was meant for the
//                     menu, so what it did is taken back. See sure().
//   aside(on)         another tool covers this one (true), or it is back (false). Not for a timer that rings.
//   note()            one line for the first screen about what runs on behind it, or ''
//   dismiss()         a double tap while no tool is open, before it closes the app: true when it was for
//                     this tool, which then says so with tell()
//   holds()           true while nothing may take over from this tool (a timer that rings)
//   tick()            called every second, open or not
//   keeps()           what it holds now, in a few words ("a list with 5 lines"), or ''; for "what do you hold?"
//   forget()          let go of all of it: "forget everything"
// and may use, from page:
//   open() leave() tell(text) redraw()   show this tool; leave the display; say one thing; draw again
//   takeOver(before)  take the display for something that cannot wait, once it is free (not over the
//                     microphone or a question). Answers whether it did (null: a timer is ringing, try again on the next tick); before() runs just before drawing.
//                     A second argument { bringBack: false }: afterwards the first screen, not the text it covered.
//   isOpen() now()    is this tool on the display; the time in milliseconds
//   get(name) post(name, body, signal)   (body: an object, or bytes) the feature's own address on the computer ("do/name")
//   ask(text)         asks a question as if it had been typed
//   sheet(what)       words in large letters over the whole phone, to hold out (sheet.js); null: gone
//   voice()           is there a microphone (glasses or the simulator)
//   hear(onSound) deaf()                 the microphone for as long as the tool is open: onSound gets
//                     pieces of 16 kHz 16-bit mono sound and who the glasses think is speaking ('self',
//                     'other', 'unknown'); hear answers whether it is on. Closing the
//                     tool or away() switches it off.
//   sure()            true when a tap was surely not the first half of Even's menu; otherwise a promise of
//                     true or, when it was, false: the tool then takes the tap back itself if untap() was not called. What cannot be taken back (words sent, a note deleted) waits for it.
//   keeps() forget()                     what all the tools hold; have all of them forget it
import timer from './timer.js';
import list from './list.js';
import quiz from './quiz.js';
import interpreter from './interpreter.js';
import kept from './kept.js';
import photo from './photo.js';
import touch from './touch.js';
import { PASS } from './text.js';

export { makeFirst } from './touch.js';
const TOOLS = [timer, list, quiz, interpreter, kept, photo, touch];
export { PASS };
export { makeSheet } from './sheet.js';      // words in large letters over the whole phone
export const STAY = 'stay';

/** The tools of one page.
 *  draw(text): put this on the display. say(text): read it out (a screen reader on the phone).
 *  home(under): nothing is open any more: show the page's own screen, or the text a tool that
 *  took over had covered (under). current(): the text on the display now.
 *  free(): may a tool take the display by itself now? now(): the time in milliseconds.
 *  Anything else (get, post, ask, hear, deaf) is handed to the tools as it is. */
export function makeTools({ draw, say = () => {}, home = () => {}, current = () => '', free = () => true, now = Date.now, kinds = TOOLS, ...more }) {
  let open = '';                           // the kind of the tool on the display, or ''
  let last = '';                           // what was drawn last, so that nothing is drawn twice
  let covered = null;                      // what a tool that took over has covered: { which, under: what that one had covered } or { text }
  const deaf = () => more.deaf?.();
  const show = () => {
    if (!open) return;
    const screen = tools[open].screen(), text = Array.isArray(screen) ? screen.join('\n') : screen;
    if (text !== last) { last = text; draw(text); }
  };
  const openUp = (which) => {
    if (open && open !== which) { deaf(); if (!tools[which].holds?.()) tools[open].aside?.(true); }
    open = which; tools[which].aside?.(false);
    last = ''; show(); say(last); return true;
  };
  /** Nothing more to show here: back to what was covered, or to the page's own screen. */
  const leave = () => {
    const back = covered;
    deaf(); open = ''; last = ''; covered = back?.under ?? null;
    if (back?.which) openUp(back.which); else home(back?.text ?? '');
    return true;
  };
  const tools = Object.fromEntries(kinds.map(({ kind, create }) => [kind, create({
    sure: () => true, ...more, now, leave, open: () => openUp(kind), isOpen: () => open === kind,
    redraw: () => { if (open === kind) show(); },
    keeps: () => Object.values(tools).map((t) => t.keeps?.() ?? '').filter(Boolean),
    forget() { deaf(); covered = null; for (const t of Object.values(tools)) t.forget?.(); if (open !== kind) { open = ''; last = ''; } more.forgot?.(); },
    tell(text) { if (open) deaf(); open = ''; last = ''; draw(text); say(text); return true; },
    takeOver(before = () => {}, { bringBack = true } = {}) {
      if (open !== kind && !free()) return false;
      if (open !== kind && tools[open]?.holds?.()) return null;
      if (open !== kind) covered = open ? { which: open, under: covered } : bringBack ? { text: current() } : null;
      before();
      return openUp(kind);
    },
  })]));
  const does = (what) => {
    if (!open) return false;
    const was = open;
    if (tools[open][what]?.() === PASS) return false;
    if (open === was) { show(); if (what !== 'close') say(last); }
    return true;
  };
  let tapped = '';                         // the tool that the last tap acted on
  const touch = (what) => { tapped = ''; return does(what); };
  /** The open tool, or the one it covers while it is only a timer that rings. */
  const meant = () => tools[tools[open]?.holds?.() && covered?.which || open];

  return {
    /** A tool from the computer. True when this page knows it and has shown it. */
    take(tool) { tapped = ''; return Object.hasOwn(tools, tool?.kind ?? '') ? Boolean(tools[tool.kind].take(tool)) : false; },
    get open() { return open; },
    /** One line for each tool that runs on while something else is on the display, or ''. */
    get note() { return Object.entries(tools).filter(([kind]) => kind !== open).map(([, t]) => t.note?.() ?? '').filter(Boolean).join('\n'); },
    tap() { const was = open, done = does('tap'); tapped = done ? was : ''; return done; },
    up: () => touch('up'), down: () => touch('down'),
    /** These are the open tool's only when it has a use for them. */
    hold: () => Boolean(meant()?.hold) && touch('hold'), letGo: () => Boolean(meant()?.letGo) && touch('letGo'), talk: () => Boolean(meant()?.talk) && touch('talk'),
    /** Would a tap switch the microphone on for a tool? */
    get listens() { return Boolean(tools[open]?.listens?.()); },
    /** The last tap was the first half of Even's own menu: what it did on a tool is taken back. */
    untap() { const t = tools[tapped]; tapped = ''; t?.untap?.(); show(); },
    /** A double tap: back to the page's own screen. */
    close() {
      tapped = '';
      if (!open) return free() && Object.values(tools).some((t) => t.dismiss?.());
      if (tools[open].close?.() !== STAY) return leave();
      show(); say(last); return true;
    },
    /** Another screen has taken the display (a question, for example): nothing here is open. */
    away() { if (open) deaf(); open = ''; last = ''; covered = null; for (const t of Object.values(tools)) t.away?.(); },
    /** The app went to the background. Answers whether a tool stays open there. */
    rest() { const t = open && tools[open]; if (!t?.rest) { this.away(); return false; } deaf(); t.rest(); return true; },
    /** It is back: what is open is drawn again, whatever was drawn meanwhile. */
    wake() { last = ''; show(); },
    /** A sentence typed on the phone: true or false (not now) from the open tool, null when it is a question. */
    typed(text, side) { return meant()?.typed ? Boolean(meant().typed(text, side)) : null; },
    /** Called every second. */
    tick() { for (const t of Object.values(tools)) t.tick?.(); show(); },
  };
}
