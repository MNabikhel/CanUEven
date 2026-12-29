// What was taken along from the computer: one card after the other, as large as it fits (along-shapes.js draws them).
//
// The whole set stands in this page's memory, so every card can be swiped with no connection. It comes with the answer to the
// page's one open question (stage.js), as soon as something is pasted. A new card takes the display by itself when that is free;
// else it waits, and never covers the microphone, a question, a timer that rings or a talk. A page without glasses, and Try it
// on the computer, hold the set but do not open it by themselves.
import { cardOf, shapesOf, doneIn, WORDS } from './along-shapes.js';
import { inLanguage, STAY } from './text.js';

const SETTLED_MS = 1000;                    // a tap this soon after a card came by itself was meant for what stood there before
const WANTED_MS = 10000;                    // asked for before the set was here: it opens when it comes, for this long
const FRESH_MS = 10 * 60000;               // a card that waited longer than this for the display stays a line on the first screen

// These only show something, unless the wearer is in the middle of something there (engaged()), and are back when the card is closed. Over any other tool a new card waits
// until it has left: a tap there may be about to say yes to a question.
const CALM = new Set(['stage', 'timer', 'list', 'steps', 'shape', 'bars', 'words', 'clock', 'stopwatch', 'counter', 'zones', 'touch', 'breathe']);

export default {
  kind: 'along',
  create(page) {
    const { now, open, leave, tell, isOpen, takeOver, redraw, post } = page;
    let cards = [], mark = '', lang = 'en', until = 0;                      // cards: { id, text, asText, card, ticked }
    let at = 0, screen = 0, waits = null;                                   // the card shown, which of its screens; waits: { id, since }: a new one that has no display yet
    let wanted = -Infinity;                                                 // when "show what I took along" was said and nothing was here yet
    let cameAt = -Infinity, before = null, wiped = '';                              // before: what the last tap changed. wiped: the card that stood here at "forget everything"
    const now_ = () => cards[at], w = () => inLanguage(WORDS, lang);
    const many = () => `${w().here}${lang === 'en' ? ': ' : '：'}${cards.length}`;
    const drawn = () => shapesOf(now_().card, { lang, screen, at, of: cards.length, ticked: now_().ticked });
    const go = (to, last = false) => { at = to; screen = last && now_().card.kind !== 'pairs' ? now_().card.screens - 1 : 0; };

    /** Another set from the computer. True when it is another one than before. */
    function came(set) {
      if (!Array.isArray(set?.cards) || typeof set.mark !== 'string' || set.mark === mark) return false;
      const was = new Map(cards.map((c) => [c.id, c])), here = now_()?.id;
      mark = set.mark; lang = set.lang ?? lang; until = now() + (set.left || 0);
      cards = set.cards.map(({ id, text, asText, shown }) => { const old = was.get(id); return old && old.asText === asText ? old : { id, text, asText, shown, card: cardOf(text, asText), ticked: old?.ticked ?? doneIn(text) }; });
      const same = cards.findIndex((c) => c.id === here);
      if (same < 0) go(Math.min(at, Math.max(0, cards.length - 1)) || 0); else { at = same; screen = Math.min(screen, now_().card.screens - 1); }
      const fresh = cards.findLast((c) => !c.shown && !was.has(c.id));      // of several, the last one pasted
      if (fresh) waits = { id: fresh.id, since: now() };
      if (wiped && cards.some((c) => c.id === wiped)) waits = { id: wiped, since: now() };
      if (waits && !cards.some((c) => c.id === waits.id)) waits = null;
      if (asked()) waits ??= { id: cards.at(-1)?.id, since: now() };
      if (!cards.length) waits = null;
      wiped = ''; before = null;
      if (!cards.length) { if (isOpen()) leave(); } else if (!showNew() && isOpen()) redraw();
      return true;
    }
    /** May a card come over what is on the display? Not over a talk, and not over a tool that may be asking something. */
    const calm = () => { const which = page.showing(); return !which || which === 'along' || (CALM.has(which) && !page.other(which).engaged?.()); };
    const asked = () => { const ago = now() - wanted; return ago >= 0 && ago < WANTED_MS; };
    /** A card that came by itself a moment ago: this touch was meant for what stood there. */
    const early = () => { const ago = now() - cameAt; return ago >= 0 && ago < SETTLED_MS; };
    /** The new card takes the display, when it may. True when it did. */
    function showNew() {
      if (!waits || !(asked() || (page.voice?.() ?? false))) return false;
      if (now() - waits.since > FRESH_MS) { waits = null; return false; }
      const to = cards.findIndex((c) => c.id === waits.id);
      if (!calm() || !takeOver(() => { go(to); waits = null; wanted = -Infinity; cameAt = now(); })) return false;
      seen();
      return true;
    }
    /** The wearer has been shown the cards: none of those that are here opens by itself any more, also not after a reload. */
    function seen() {
      const last = cards.findLast((c) => !c.shown);
      if (!last || !page.voice?.()) return;
      for (const c of cards) c.shown = true;
      Promise.resolve(post('along-shown', { id: last.id })).catch(() => {});  // not told: it opens once more after a reload
    }
    /** Opened by hand: at the card that waits, else where it was left. */
    const opening = () => { if (waits) go(cards.findIndex((c) => c.id === waits.id)); waits = null; seen(); };
    const gone = () => { cards = []; waits = before = null; wanted = -Infinity; at = screen = until = 0; };

    return {
      came,
      /** What goes with the page's open question: which set it holds, and that there are glasses here. */
      asksWith: () => { const more = [...(mark ? [`along=${encodeURIComponent(mark)}`] : []), ...(page.voice?.() ? ['on=1'] : [])]; return more.length ? `?${more.join('&')}` : ''; },
      take(tool) {
        // the order carries no words of the cards: they come with the page's open question alone, and so are in no chat and no answer
        lang = tool.lang ?? lang;
        const stage = page.other('stage');
        if (tool.do === 'done') { gone(); mark = ''; if (isOpen()) leave(); stage?.askNow?.(); return false; }       // the answer says it
        if (!cards.length) { wanted = now(); stage?.askNow?.(); return false; }
        opening();
        return open();
      },
      screen: () => drawn().words,
      picture: () => { const { words, ...all } = drawn(); return { ...all, words: words.join('\n') }; },
      tap() {
        const { card, ticked } = now_();
        before = null;
        if (early()) return;
        before = { of: now_(), ticked, screen };
        if (card.kind === 'pairs') screen = (screen + 1) % card.screens;
        if (card.kind !== 'list') return;
        const done = ticked.includes(screen);
        now_().ticked = done ? ticked.filter((i) => i !== screen) : [...ticked, screen];
        const next = done ? -1 : card.parts.items.findIndex((_, i) => i > screen && !ticked.includes(i));
        if (next !== -1) screen = next;                                  // on to the next one that is open, as in a list (list.js)
      },
      close: () => (early() ? STAY : undefined),
      /** The tap was the first half of Even's own menu. */
      untap() { if (before && before.of === now_()) { before.of.ticked = before.ticked; screen = before.screen; } before = null; },
      down() { const { card } = now_(); if (card.kind !== 'pairs' && screen < card.screens - 1) screen++; else if (at < cards.length - 1) go(at + 1); },
      up() { const { card } = now_(); if (card.kind !== 'pairs' && screen > 0) screen--; else if (at > 0) go(at - 1, true); },
      note: () => (cards.length ? many() : ''),
      swipes: () => cards.length > 0,
      fromHome: () => opening(),
      comesBack: () => cards.length > 0,                                    // a question asked over a card goes back to it
      empty: () => !cards.length,
      keeps: () => (cards.length ? many() : ''),
      tick() {
        if (cards.length && now() >= until) { gone(); mark = ''; if (isOpen()) leave(); return; }
        showNew();
      },
      stepped(by) { until += by; cameAt += by; wanted += by; if (waits) waits.since += by; },
      /** "Forget everything", which this page can hear of half a minute late: what was pasted since then is still there, and comes again. */
      forget(was) { const here = isOpen() || was === 'along' ? now_()?.id : ''; gone(); mark = ''; if (isOpen()) leave(); wiped = here; page.other('stage')?.askNow?.(); },
      shelve() { /* Work IQ went off: these are the wearer's own words, and stay */ },
    };
  },
};
