// The screen "My things": what the owner gives the glasses, or asked CanUEven to keep. "Send to glasses" stands open on
// top. Every other part is a file of its own in this folder with a line in PARTS, and one closed line under it.
//
// A part is { id, name, about, mount(box, page) }: name and about are the line, about is a few plain words; mount fills
// the box (an element) that the line opens to, and is called once. page offers
//   get(name) post(name, body)   the feature's own address for this computer ("pc/name", features/index.mjs)
//   say(text)                    read out by a screen reader
//   count(text)                  how the line stands (a number, or "Off"); '' when there is nothing
//   shown(fn)                    fn runs each time the person opens the screen: load what it shows
// Put text on the page with textContent, never with innerHTML: it can come from a file or a model.
// What the person wrote is marked translate = false, so that it is never put into Chinese; every other sentence
// needs its Chinese words in settings-words.js.
//
// How it looks comes from panel.html, for every part and for light and dark: write no colours here. Buttons: press() of
// rows.js (class "btn"), and class "text" for one that looks like a link. A field: class "field" around the input and
// its button. Small words: class "small soft". A box to tick: a label with class "option" around the input and a span.
// A thing to know before saying yes: class "care". A list: ul.things > li.
import { make, makeRows } from './rows.js';
import kept from './kept.js';
import memory from './memory.js';
import names from './speech.js';
import { talks, send } from './stage.js';
import cards from './cards.js';
import papers from './papers.js';

export const PARTS = [papers, kept, memory, talks, cards, names];

/** Draws the screen in box. A part that fails leaves the others standing. */
export function mountThings(box, page) {
  const list = make('ul', { className: 'closed' }), add = makeRows(list, { wide: true }), top = make('div', { id: 'things-send' });
  const mount = (part, inside, more) => { try { part.mount(inside, { count() {}, ...page, ...more }); } catch (e) { inside.textContent = `This part did not open: ${e.message}`; } };
  box.append(top, make('div', { className: 'gap' }, list));
  mount(send, top);
  for (const part of PARTS) {
    const inside = make('div'), row = add({ id: `things-${part.id}`, name: part.name, about: part.about, inside });
    mount(part, inside, { count: row.count });
  }
}
