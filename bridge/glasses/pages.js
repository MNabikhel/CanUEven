// A text cut into pages for the glasses, for anything that shows a long text: 7 lines a page,
// never a word lost, every page small enough for a text container and for the swipes to
// arrive. The measuring is in card.js.
import { pagesOf } from './card.js';

export const pages = (text) => pagesOf(text);
