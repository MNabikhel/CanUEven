// The tools on the glasses. The computer recognises what was asked for and sends { kind, ... }
// (features/); the tool of that kind, a file of its own in this folder with a line in TOOLS,
// decides what is drawn and what taps and swipes do. Everything is held in the page's memory:
// closing the app forgets it, but for the timers and the lists, which a new page takes back (carried.js).
//
// A tool is { kind, create(page) }; create answers an object with
//   take(tool)        what the computer sent. Ends with open() (draw me) or tell(text) (only say
//                     something), and answers what that answers.
//   screen()          the lines to show now, at most LINES lines of LINE_WIDTH (text.js), or a string,
//                     or a drawn screen, with pictures in it (draw.js)
//   tap() up() down() what a tap and the swipes do; the screen is drawn again after each. A tap that
//                     answers PASS belongs to the page: it asks a question. All may be left out.
//   close()           a double tap: the tool leaves the display (forget what should not stay). One that
//                     answers STAY has something to say first: it is drawn again, and stays.
//   away()            another screen took the display, or the app went to the background. Must stop
//                     anything the tool has switched on.
//   back()            a swipe while nothing is open: a tool that waits behind (a paused talk) opens and
//                     answers true
//   fromHome()        the first screen's swipe down is about to open it: show what its line was about
//   rest(why)         the app went to the background (the phone locked, the glasses' own menu). A tool
//                     that has it switches off what it has switched on and stays; others get away(). why: 'left', 'worn' (the glasses came off), 'sound' (they are
//                     out of reach) or 'display' (they do not take the screen that says it is on)
//   picture()         shapes instead of the text of screen(): { shapes, bottom, words } for glasses/paint.js, or null
//   voice()           the same as CanUEven's own listening screen: { shapes, main, bottom } (voice.js), or null
//   shown()           what screen() or picture() answered last is on the display now (a page with confirms: true)
//   asks()            true while a tap says yes to a question: it counts only once the question is on the display
//   covered(by)       another tool took the display, and the microphone went off with it
//   words()           what a screen reader on the phone says instead of screen(). For a tool that shows
//                     what must not stay in the page.
//   typed(text, side) a sentence typed on the phone while the tool is open, or covered by one that took
//                     over: true when it was taken, false for not now, null when it is a question after all.
//   wantsWords()      true while what is typed on the page is taken as said to this tool, so the page's box says so
//   typing()          typing has begun in that box
//   hold() letGo()    holding the touchpad and letting go, for a tool that listens. Without them a hold
//                     asks a question, which closes the tool.
//   talk()            the phone's Talk button, for the same tool: never more than starting and ending a turn
//   listens()         would a tap switch the microphone on now?
//   untap()           Even's own menu opens with a tap and then a hold: the tap just made was meant for the
//                     menu, so what it did is taken back. See sure().
//   engaged()         true while the wearer is in the middle of something here (a question, a talk): what comes by itself waits. It changes
//                     nothing about a tap: that is asks()
//   aside(on)         another tool covers this one (true), or it is back (false). Not for a timer that rings.
//   note()            one line for the first screen about what runs on behind it, or '': how it stands, not
//                     what a touch does. FIRST below says whose line comes first.
//   swipes()          true: a swipe down on the first screen opens the tool when its line is the first one
//   about()           while this tool is on the display, a question is about something: an object that
//                     goes to the computer with the question (ctx.about in features/index.mjs), or null
//   didLast()         what it did last, by voice or by touch: { kind, did, label, at (now()) }, or null. Goes along with a
//                     question as about.last for three minutes, so that "undo" and "make it fifteen" are about it
//   empty()           true: there is nothing to show (any more), so do not go back to this tool
//   comesBack()       true: when a question or another tool has had the display, this one gets it back
//   passes()          true: it is only there for a moment (the visit of an app). What was there before the
//                     question comes back after it: the tool that waits keeps its place, and an answer is shown again (before)
//   dismiss()         a double tap while no tool is open, before it closes the app: true when it was for
//                     this tool, which then says so with tell()
//   holds()           true while nothing may take over from this tool (a timer that rings)
//   reminds()         since when a reminder of it that nobody has tapped is on the display, or 0
//   keepsClear()      true while nothing may draw over this tool (the notes of a talk that runs): takeOver
//                     answers false, so what cannot wait is tried again later
//   due()             what is waiting to take the display: [{ id, text }], text being one short line
//   tick()            called every second, open or not
//   keeps()           what it holds now, in a few words ("a list with 5 lines"), or ''; for "what do you hold?"
//   forget()          let go of all of it: "forget everything"
// and may use, from page:
//   open() leave() tell(text) redraw()   show this tool; leave the display; say one thing; draw again.
//                     leave(true) goes to the page's own screen, whatever the tool had covered
//   takeOver(before)  take the display for something that cannot wait, once it is free (not over the
//                     microphone or a question). Answers whether it did (null: a timer is ringing, try again on the next tick); before() runs just before drawing.
//                     A second argument { bringBack: false }, for what the person chose just now: afterwards the first screen, not the text
//                     it covered. Anything else came by itself: a tap or a double tap in its first 0.6 s does nothing to it.
//   before()          only used here, after a tool that passes(): shows the answer again that the question was asked
//                     over, and answers whether it did. A page may leave it out: then it is as after any other tool.
//   others()          one line about what runs on behind this tool, or ''
//   dues()            what the other tools are waiting to show (their due()), for a tool that keeps clear
//   keptClear()       true while the tool on the display keeps it clear
//   showing()         the kind of the tool on the display, or '': what comes by itself waits for some of them (along.js)
//   turn()            false while a reminder of another tool has the display for its first minute: the next one waits for it
//   isOpen() now()    is this tool on the display; the time in milliseconds
//   get(name, ms) post(name, body, signal, ms)   (body: an object, or bytes; ms: how long to wait) the feature's own address on the computer ("do/name")
//   held()            the saved reminders of the next hours that the phone's page holds for its first screen (reminders.js)
//   waiting()         the tool that gets the display back when this one leaves (comesBack), or ''
//   other(kind)       another tool, to use what it offers (the timer: start, leftOf)
//   ask(text)         asks a question as if it had been typed
//   finish(what)      records the end of a sentence that was begun (touch.js), null: not any more. unfinished(): is one
//                     being said now, or still to be said
//   sheet(what)       words in large letters over the whole phone, to hold out (sheet.js); null: gone
//   voice()           is there a microphone (glasses or the simulator)
//   hear(onSound) deaf()                 the microphone for as long as the tool is open: onSound gets
//                     pieces of 16 kHz 16-bit mono sound and who the glasses think is speaking ('self',
//                     'other', 'unknown'); hear answers whether it is on. Closing the
//                     tool or away() switches it off.
//   sure()            true when a tap was surely not the first half of Even's menu; otherwise a promise of
//                     true or, when it was, false: the tool then takes the tap back itself if untap() was not called. What cannot be taken back (words sent, a note deleted) waits for it.
//   keeps() forget()                     what all the tools hold; have all of them forget it
//   carry             only on the phone's page: what carried.js needs to give the next page the timers and the lists
import timer from './timer.js';
import list from './list.js';
import quiz from './quiz.js';
import captions from './captions.js';
import steps from './steps.js';
import focus from './focus.js';
import breathe from './breathe.js';
import practice from './practice.js';
import cards from './cards.js';
import decide from './decide.js';
import papers from './papers.js';
import interpreter from './interpreter.js';
import connect from './connect.js';
import slots from './slots.js';
import brief from './brief.js';
import plug from './plug.js';
import desk from './desk.js';
import kept from './kept.js';
import reminders from './reminders.js';
import meant from './meant.js';
import did from './did.js';
import photo from './photo.js';
import builder from './builder.js';
import touch from './touch.js';
import stage from './stage.js';
import along from './along.js';
import app from './app.js';
import write from './write.js';
import bars from './bars.js';
import shape from './shape.js';
import sight from './sight.js';
import words from './words.js';
import face from './clock.js';
import stopwatch from './stopwatch.js';
import counter from './counter.js';
import zones from './zones.js';
import carried from './carried.js';
import { PASS, STAY, cut } from './text.js';

export { makeFirst, finished, inTheBox } from './touch.js';
// The lines of the first screen, in this order. What cannot wait comes first; a list waits for as long as it is there.
const FIRST = ['timer', 'focus', 'stage', 'steps', 'along', 'app', 'list'], MOST_LINES = 2;
const TOOLS = [timer, list, quiz, steps, focus, breathe, captions, practice, cards, decide, interpreter, connect, desk, plug, slots, brief, kept, reminders, photo, touch, stage, along, papers, app, write, bars, shape, words, face, builder, stopwatch, counter, zones, did, meant, sight, carried];
export { PASS, STAY };
export { newerOf } from './carried.js';
const JUST_NOW_MS = 3 * 60000;               // how long "undo" is about what a tool did last
export { makeSheet } from './sheet.js';      // words in large letters over the whole phone

const TURN_MS = 60000;                      // a reminder that nobody taps gives way to the next one after this long, and comes back after that one's turn
const CAME_MS = 600, ASKS = new Set(['connect', 'builder', 'reminders', 'kept', 'plug', 'did', 'app']);
const SET_BACK = 2000;                     // ms: a smaller step back is the clock being put right
/** The tools of one page.
 *  draw(text, full, picture, drawn, voice): put this on the display; picture, drawn and voice are the same as shapes, as pictures or as a sign with words, or null. say(text): read it out (a screen reader on the phone).
 *  home(under): nothing is open any more: show the page's own screen, or the text a tool that
 *  took over had covered (under). current(): the text on the display now.
 *  free(): may a tool take the display by itself now? now(): the time in milliseconds.
 *  talks(): does the page's own screen say that a tap talks? Then it does, whatever waits behind.
 *  Anything else (get, post, ask, hear, deaf) is handed to the tools as it is. */
export function makeTools({ draw, say = () => {}, home = () => {}, current = () => '', free = () => true, now = Date.now, kinds = TOOLS, ...more }) {
  let open = '';                           // the kind of the tool on the display, or ''
  let last = '';                           // what was drawn last, so that nothing is drawn twice
  let ticked = now();                      // the time at the last tick
  let drawnTexts = '';                     // what a drawn screen writes beside its picture: the time of day is in none of its words
  let shownText = '';                      // its words alone, without the shapes that the key holds
  let there = '';                          // what the page has said is really on the display (confirms)
  let covered = null;                      // what a tool that took over has covered: { which, then } or { text }
  let under = '';                          // the tool that gets the display back after a question
  let about = null;                        // what the question being asked now is about
  let card = '';                           // the card it is said over: 'meant' (an offer) or 'along' (what was taken along)
  let due;                                // the reminder of an app the question asked now is said over
  let offered = [];                       // what that card offered, while it was on the display
  let quiet = false;                       // a tool is taken without a word: nothing is drawn or said
  // One rule for every screen, so that a new one cannot be forgotten: when it is back after something covered it
  // (a timer that rang), or something comes up by itself (a reminder), a tap or a double tap right then is still meant for what was there before.
  let cameAt = -Infinity, held = '';
  const early = () => { const ago = now() - cameAt; return ago >= 0 && ago < CAME_MS; };      // not after the clock is set back
  { const [d, s] = [draw, say]; draw = (...a) => { if (!quiet) d(...a); }; say = (...a) => { if (!quiet) s(...a); }; }
  const unseen = () => Boolean(more.confirms && open && there !== last && tools[open].asks?.());   // a question nobody has seen
  const deaf = () => more.deaf?.();
  const waits = () => (under && tools[under].comesBack?.() ? under : (under = ''));   // it can have been closed by the question
  const keyOf = (text, picture) => (picture ? `${text}\n${JSON.stringify(picture)}` : text);
  const show = () => {
    if (!open) { held = ''; return; }
    const rings = open === 'timer' ? tools[open].holds() : '';       // other tools hold too, for other reasons
    if (rings !== held) cameAt = now();                   // it rings, the next one does, or what it rang over is back
    held = rings;
    const screen = tools[open].screen(), drawn = screen?.pictures ? screen : null, lines = drawn ? drawn.words : screen;
    const text = shownText = Array.isArray(lines) ? lines.join('\n') : lines, picture = tools[open].picture?.() ?? null, voice = tools[open].voice?.() ?? null, key = keyOf(text, picture ?? voice);
    // a new time of day alone (once a minute) is drawn, but it is no new screen: nothing is read out, and a question that was seen stays seen
    const texts = drawn ? drawn.texts.filter((t) => !t.under).map((t) => t.text).join('\n') : '', same = key === last;
    if (!same || texts !== drawnTexts) { last = key; drawnTexts = texts; if (!same) there = ''; if (picture) draw(text, true, picture); else if (drawn) draw(text, true, null, drawn); else if (voice) draw(text, true, null, null, voice); else draw(text); }
    else if (there === key) tools[open].shown?.();
  };
  let said = '';
  const aloud = (how) => {
    const text = tools[open]?.words?.() ?? tools[open]?.picture?.()?.words ?? shownText, plain = (s) => s.replace(/\d+/g, '');
    if (how && (how === 'words' ? plain(text) === plain(said) : text === said)) return;
    said = text; say(text);
  };
  const openUp = (which) => {
    if (open && open !== which) { const was = tools[open]; open = ''; deaf(); was.covered?.(which); if (!tools[which].holds?.()) was.aside?.(true); }
    if (open !== which) tools[which].comesUp?.();
    open = which; tools[which].aside?.(false); last = ''; show(); aloud(); if (under === which && !tools[which].passes?.()) under = ''; return true;
  };
  /** Nothing more to show here: back to what was covered, or to the page's own screen. */
  const leave = (all = false) => {
    let back = all ? null : covered, passed = !all && tools[open]?.passes?.();
    while (back?.which && tools[back.which].empty?.()) { passed ||= tools[back.which].passes?.(); back = back.then; }   // it ended while something else covered it
    deaf(); open = ''; last = ''; covered = back?.then ?? null;
    if (back?.which) cameAt = now();
    if (back?.which) openUp(back.which); else if (passed && !back && more.before?.()) return true; else if (!all && !back && waits()) openUp(under); else home(back?.text ?? '');
    return true;
  };
  /** What runs on behind the display: [{ kind, text, opens, ends }]. ends: a double tap on the first screen is for this one
   *  (a picture in use), and its line says so: it is never left out. */
  const notes = (but) => {
    const place = (kind) => (FIRST.indexOf(kind) + 1 || FIRST.length + 1);
    const all = Object.entries(tools).filter(([kind]) => kind !== but).map(([kind, t]) => ({ kind, text: t.note?.() ?? '', opens: Boolean(t.swipes?.()), ends: Boolean(t.dismiss) }))
      .filter((n) => n.text).sort((a, b) => b.opens - a.opens || place(a.kind) - place(b.kind));
    const kept = all.filter((n) => n.ends).slice(0, 1);
    return [...all.filter((n) => !n.ends).slice(0, MOST_LINES - kept.length), ...kept];
  };
  const tools = Object.fromEntries(kinds.map(({ kind, create }) => [kind, create({
    sure: () => true, ...more, now, leave, open: () => openUp(kind), other: (which) => tools[which], waiting: () => { const which = waits(); return which && which !== kind ? which : ''; }, isOpen: () => open === kind, others: () => notes(kind)[0]?.text ?? '',
    redraw: (how) => { if (open === kind) { show(); if (how) aloud(how); } },
    keeps: (forgetting) => Object.values(tools).map((t) => t.keeps?.(forgetting) ?? '').filter(Boolean),
    dues: () => Object.values(tools).flatMap((t) => t.due?.() ?? []),
    turn: () => open === kind || !(now() - (tools[open]?.reminds?.() || -Infinity) < TURN_MS),
    keptClear: () => Boolean(tools[open]?.keepsClear?.()), showing: () => open,
    forget() { deaf(); covered = null; for (const t of Object.values(tools)) t.forget?.(); under = ''; about = null; card = ''; if (open !== kind) { open = ''; last = ''; } more.forgot?.(); },
    tell(text) { if (open) deaf(); open = ''; last = ''; draw(text, true, null, null, null, true); say(text); return true; },
    takeOver(before = () => {}, { bringBack = true } = {}) {
      if (open !== kind && (tools[open]?.keepsClear?.() || !free(kind))) return false;
      if (open !== kind && tools[open]?.holds?.()) return null;
      // two reminders that take turns stand in this chain once each, however long nobody taps
      if (open !== kind) covered = open ? { which: open, then: tools[open].reminds?.() && covered?.which === kind ? covered.then : covered } : bringBack ? { text: current() } : null;
      before();
      if (bringBack) cameAt = now();                      // it came by itself; a picture (photo.js) was chosen by the person
      return openUp(kind);
    },
  })]));
  const does = (what) => {
    if (!open && what === 'tap' && more.talks?.()) return false;            // the page has just said that a tap talks
    if (!open && what === 'down' && free()) {
      const line = notes().find((n) => n.opens && current().includes(n.text));              // the first one that the display shows
      if (line) { tools[line.kind].fromHome?.(); return openUp(line.kind); }
    }
    if (!open) {
      // after a question the display goes back to the tool it was asked from
      if (what === 'tap' || what === 'close') return waits() && free() ? openUp(under) : false;
      return Object.values(tools).some((t) => t.back?.());
    }
    const was = open;
    if (what === 'tap' && (early() || unseen())) return true;
    if (tools[open][what]?.() === PASS) return false;
    if (open === was) { show(); if (what !== 'close') aloud('new'); }
    return true;
  };
  let tapped = '';                         // the tool that the last tap acted on
  const touch = (what) => { tapped = ''; return does(what); };
  /** The open tool, or the one it covers while it is only a timer that rings. */
  const meant = () => tools[tools[open]?.holds?.() && covered?.which || open];

  return {
    /** "Forget everything" was said on another screen: what the tools here hold goes too. */
    forgetAll() {
      const was = open;
      tapped = ''; deaf(); covered = null; under = ''; about = null; card = ''; open = ''; last = '';
      for (const t of Object.values(tools)) t.forget?.(was);
      more.forgot?.(); if (was) home('');
    },
    /** Work IQ went off: what came from it goes. What the wearer set themselves (timers, lists) stays, on this page only. */
    leaveWorkIq() {
      const was = open;
      const theirs = [was, under].filter((kind) => tools[kind]?.shelve);
      tapped = ''; deaf(); covered = null; under = ''; about = null; card = ''; open = ''; last = '';
      for (const t of Object.values(tools)) (t.shelve ?? t.forget)?.call(t);
      under = theirs.find((kind) => tools[kind].comesBack?.()) ?? '';   // the next order is about the same list
      more.forgot?.(); if (was) home('');
    },
    /** A tool from the computer. True when this page knows it and has shown it. */
    take(tool) { tapped = ''; return Object.hasOwn(tools, tool?.kind ?? '') ? Boolean(tools[tool.kind].take(tool)) : false; },
    /** A tool from the computer that is not to be looked at now: a timer that starts while an answer is read. */
    behind(tool) {
      if (open || !Object.hasOwn(tools, tool?.kind ?? '')) return this.take(tool);
      quiet = true;
      try { return Boolean(tools[tool.kind].take(tool)); } finally { quiet = false; open = ''; last = ''; if (under === tool.kind) under = ''; }
    },
    /** This text comes when the open tool leaves: the answer to a question that came with the order. */
    under(text) { if (open) covered = { text }; },
    /** The kinds of tools that hold something, on the display or behind it: goes with a question. */
    get has() { return Object.keys(tools).filter((kind) => tools[kind].keeps?.()); },
    /** The timers that run, on the display or behind it: their names go with a question too. */
    get timers() { return tools.timer?.about?.()?.timers ?? []; },
    /** A timer that is up and waits for the display, as one short line, or '': the page can say it while a slow answer is worked out. */
    get dueNow() { return cut(tools.timer?.due?.()[0]?.text); },
    /** When the running timers are up, for the day on the first screen. */
    get ends() { return tools.timer?.ends?.() ?? []; },
    /** How many timers, and whether a list, are kept from before and say nothing about themselves: a number, no words. */
    get older() { const { timers = 0, reminders = 0 } = tools.timer?.older?.() ?? {}, list = Boolean(tools.list?.older?.()); return timers || reminders || list ? { timers, reminders, list } : undefined; },
    /** A stamp of the last change of the timers and of the list: the same as long as nothing changed them. The computer's chat
     *  takes back only its own last change (panel/chat.js). */
    get marks() { return Object.fromEntries(['timer', 'list'].map((kind) => { const did = tools[kind]?.didLast?.(); return [kind, did ? `${did.did} ${did.at}` : '']; })); },
    /** The list this page holds, for the computer's chat to show on its card. */
    get list() { const held = tools.list?.about?.() ?? null; return held?.held ? null : held; },
    get open() { return open; },
    /** The lines of the first screen: what runs on while something else is on the display, two at most. */
    get notes() { return notes(open).map(({ kind, text, opens, ends }) => ({ kind, text, opens, ends })); },
    get note() { return notes(open).map((n) => n.text).join('\n'); },
    tap() { const was = open, ignored = open && (early() || unseen()), done = does('tap'); tapped = done && !ignored ? was : ''; return done; },
    up: () => touch('up'), down: () => touch('down'),
    /** These are the open tool's only when it has a use for them. */
    hold: () => Boolean(meant()?.hold) && touch('hold'), letGo: () => Boolean(meant()?.letGo) && touch('letGo'), talk: () => Boolean(meant()?.talk) && touch('talk'),
    /** Does holding the touchpad talk here, or has the open tool a use of its own for it? */
    get holdTalks() { return Boolean(open) && !meant()?.hold; },
    /** Is a timer ringing on the display? */
    /** Is "Send what your app holds?" on the display, waiting for a tap? */
    get asking() { return open === 'sight' && tools.sight.asking(); },
    get rings() { return Boolean(tools[open]?.holds?.()); },
    /** Would a tap switch the microphone on for a tool? */
    get listens() { return Boolean(tools[open]?.listens?.()); },
    /** Is what is typed on the page said to the open tool? */
    get wantsWords() { return Boolean(tools[open]?.wantsWords?.()); },
    /** Words are being typed on the page for the open tool. */
    typing() { tools[open]?.typing?.(); show(); },
    /** A tap on the glasses, before anybody has a use for it: a hold after it takes back this one, not an older one. */
    clicked() { tapped = ''; },
    /** The last tap was the first half of Even's own menu: what it did on a tool is taken back. */
    untap() { const t = tools[tapped]; tapped = ''; t?.untap?.(); show(); },
    /** "Do this" for a question of a tool was pressed on the computer's screen: the same question closes here, and
     *  today's reminders that run here go with the saved ones, as on a tap. */
    answeredElsewhere({ kind, id, today } = {}) {
      if (kind !== 'reminders') return;
      if (today) tools.timer?.dropReminders?.();
      tools.reminders?.answered?.(id);
      show();
    },
    /** A double tap: back to the page's own screen. */
    close() {
      tapped = '';
      if (!open) return does('close') || (free() && Object.values(tools).some((t) => t.dismiss?.()));
      if (early()) return true;                                // meant for the screen before, as a tap is
      if (tools[open].close?.() !== STAY) return leave();
      if (open) { show(); aloud(); } return true;
    },
    /** What a tap and a double tap would do on a message of a tool, as does() and close() above carry them out:
     *  back: to what a question was asked over; forgets: a double tap is taken by a picture in use. */
    get onMessage() { const back = Boolean(!open && waits() && free()); return { back, forgets: !back && free() && notes().some((n) => n.ends) }; },
    /** Would closing, or a tap, go back to a tool that a question was asked over? */
    get waiting() { return Boolean(!open && waits()); },
    /** A question was called off: the tool it was asked over is back. False when there is none. */
    goBack: () => !open && Boolean(waits()) && openUp(under),
    /** The page tells that this is on the display now, for a page that was made with confirms: true. */
    shown(text, picture) { const key = keyOf(text, picture); if (open && key === last) { there = key; tools[open].shown?.(); } },
    /** What the question asked now is about (a step, for example), or null. */
    get about() { return about; },
    /** The card the question asked now is said over: "no thanks" closes that one, and nothing behind it (features/closes-card.mjs). */
    get card() { return card || undefined; },
    /** The reminder of an app the question asked now is said over: "done" is about that (features/hears.mjs). */
    get due() { return due; },
    /** The lines that card offered, for a spoken yes. */
    get offered() { return card === 'meant' && offered.length ? offered : undefined; },
    /** Another screen has taken the display (a question, for example): nothing here is open. */
    away() {
      tapped = '';
      offered = open === 'meant' ? tools.meant.offered() : [];      // only what is on the display now: not what a ringing timer covers
      // a timer that rings only covers what was there: the question is about that, and goes back to it
      let from = open, below = covered;
      while (from && tools[from].holds?.() && below?.which) { from = below.which; below = below.then; }
      if (from && tools[from].comesBack?.()) under = from;
      if (!from || tools[from].holds?.()) { from = waits(); if (tools[from]?.onlyShown) from = ''; }      // a draft behind a newer answer is not meant
      about = (from && tools[from].about?.()) || null;
      due = open === 'app' ? tools.app.reminded() : undefined;
      card = ['meant', 'along'].includes(from) ? from : open === 'app' && tools.app.asks() ? 'delete' : ['kept', 'reminders'].includes(open) && tools[open].offers?.() ? 'offer' : '';
      // 'delete': "Delete this app?", which a no closes and only a tap answers with yes. 'offer': "Keep this?", "Set this reminder?": a no is "never mind" (features/takeback.mjs)
      // "undo", "make it fifteen" said soon after: about the last thing a tool did, whatever is on the display
      const did = Object.values(tools).map((t) => t.didLast?.()).filter((l) => l && now() - l.at < (l.keep ?? JUST_NOW_MS)).sort((a, b) => b.at - a.at)[0];
      if (did) about = { ...about, last: { ...did, keep: undefined, label: String(did.label ?? '').slice(0, 40) } };
      if (open) deaf(); open = ''; last = ''; covered = null; for (const t of Object.values(tools)) t.away?.();
    },
    /** The app went to the background. Answers whether a tool stays open there. */
    rest(why = 'left') { const t = open && tools[open]; if (!t?.rest) { this.away(); return false; } deaf(); t.rest(why); return true; },
    /** It is back: what is open is drawn again, whatever was drawn meanwhile. */
    wake() { last = ''; show(); },
    /** A sentence typed on the phone: true or false (not now) from the open tool, or from the one a ringing
     *  timer covers; null when it is a question. */
    typed(text, side) {
      for (const tool of [tools[open], tools[covered?.which]]) if (tool?.typed) {
        const took = tool.typed(text, side);
        if (took !== null) { show(); return Boolean(took); }
      }
      return null;
    },
    /** Called every second. A clock that was set back would make every length of time last that much
     *  longer: what counts one (a timer, a focus session) is moved back with it. Forwards, nothing
     *  moves: that is also what a phone that slept looks like. */
    tick() {
      const time = now(), by = time - ticked;
      ticked = time;
      for (const t of Object.values(tools)) { if (by < -SET_BACK) t.stepped?.(by); t.tick?.(); }
      show();
    },
  };
}
