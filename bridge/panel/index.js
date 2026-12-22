// The screen "My things": what the owner gives the glasses, or asked CanUEven to keep. Each part
// is a file of its own in this folder with a line in PARTS, and gets a box on that screen. With no
// parts the screen is not in the menu.
//
// A part is { id, title, about, open, mount(box, page) }: about is one plain sentence under the title; open is the
// button that opens the part, such as "Add a paper"; mount fills the box (an element) and is called once. page offers
//   get(name) post(name, body)   the feature's own address for this computer ("pc/name", features/index.mjs)
//   say(text)                    read out by a screen reader
//   count(text)                  how many there are, next to that button: "3 papers"
//   shown(fn)                    fn runs each time the person opens the screen: load what it shows
// Put text on the page with textContent, never with innerHTML: it can come from a file or a model.
//
// How it looks comes from panel.html, for every part and for light and dark: write no colours
// here. Buttons: class "act" (the one main thing), "plain" (the rest), "small" in a row of a list.
// A row of buttons: class "buttons". Fields: a label with class "field" before the input, class
// "help" for the small words under it. A box to tick: a label with class "tick" around the input and a span.
// A list: ul.apps > li > span.title, div.row-buttons, span.detail. Words of warning: class "warn".
import kept from './kept.js';
import words from './speech.js';
import { talks, send } from './stage.js';
import cards from './cards.js';
import papers from './papers.js';

export const PARTS = [
  papers,
  kept,
  talks,
  send,
  cards,
  words,
];
