// The screen "My things": what the owner gives the glasses, or asked CanUEven to keep. Each part
// is a file of its own in this folder with a line in PARTS, and gets a box on that screen. With no
// parts the screen is not in the menu.
//
// A part is { id, title, about, mount(box, page) }: about is one plain sentence under the title;
// mount fills the box (an element) and is called once. page offers
//   get(name) post(name, body)   the feature's own address for this computer ("pc/name", features/index.mjs)
//   say(text)                    read out by a screen reader
//   shown(fn)                    fn runs each time the person opens the screen: load what it shows
// Put text on the page with textContent, never with innerHTML: it can come from a file or a model.
import { talks, send } from './stage.js';

export const PARTS = [
  talks,
  send,
];
