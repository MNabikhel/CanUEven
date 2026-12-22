// The screen "My things": what the owner gives the glasses, or asked CanUEven to keep. "Send to glasses" stands open on
// top. Every other part is a file of its own in this folder with a line in PARTS, and one row in the box under it.
//
// A part is { id, name, about, mount(box, page) }: name and about are the row, about is a few plain words; mount fills
// the box (an element) that the row's button opens, and is called once. page offers
//   get(name) post(name, body)   the feature's own address for this computer ("pc/name", features/index.mjs)
//   say(text)                    read out by a screen reader
//   count(text)                  the number beside the name; '' when there is nothing
//   call(text)                   what the row's button says while it is closed; "Open" until this is used
//   shown(fn)                    fn runs each time the person opens the screen: load what it shows
// Put text on the page with textContent, never with innerHTML: it can come from a file or a model.
// What the person wrote is marked translate = false, so that it is never put into Chinese; every other sentence
// needs its Chinese words in settings-words.js.
//
// How it looks comes from panel.html, for every part and for light and dark: write no colours
// here. Buttons: class "act" (the one main thing), "plain" (the rest), "small" in a row of a list.
// A row of buttons: class "buttons". Fields: a label with class "field" before the input, class
// "help" for the small words under it. A box to tick: a label with class "tick" around the input and a span.
// A list: ul.apps > li > span.title, div.row-buttons, span.detail. Words of warning: class "warn".
import { make, help, makeRows } from './rows.js';
import kept from './kept.js';
import memory from './memory.js';
import names from './speech.js';
import { talks, send } from './stage.js';
import cards from './cards.js';
import papers from './papers.js';

export const PARTS = [papers, kept, memory, talks, cards, names];

/** Draws the screen in box. A part that fails leaves the others standing. */
export function mountThings(box, page) {
  const list = make('ul', { className: 'rows' }), add = makeRows(list), top = make('div', { className: 'box', id: 'things-send' });
  const mount = (part, inside, more) => { try { part.mount(inside, { count() {}, call() {}, ...page, ...more }); } catch (e) { inside.textContent = `This part did not open: ${e.message}`; } };
  box.append(top, make('div', { className: 'box' }, list, help('What is kept here stays on this computer.')));
  mount(send, top);
  for (const part of PARTS) {
    const inside = make('div'), row = add({ id: `things-${part.id}`, name: part.name, about: part.about, label: 'Open', spoken: part.name, inside });
    mount(part, inside, { count: row.count, call: row.call });
  }
}
