// Home while no AI is chosen yet: the display of Try it stands there, with three sentences that need none. A press runs
// the sentence on that display. Two quiet ways lead on, one press each: to the code for the phone, and to choosing an AI.
import { TRY_FIRST } from '../glasses/sayings.js';
import { pageLanguage } from '../glasses/language.js';

export const WORDS = {
  ai: ['Choose an AI', 'Ask it anything: choose an AI'], code: ['Show the code for the phone', 'I have the glasses: connect them'],
  hide: { ai: 'Hide the choice', code: 'Hide the code', reason: 'Hide this' },
  why: 'That needs an AI, and none is chosen yet. Choose one here. The sentences above work without.',
};
/** run(text): the sentence on the display.
 *  open(what): 'ai' or 'code' is opened, or closed again. */
export function makeTryFirst({ $, run, open }) {
  let tried = false; try { tried = localStorage.getItem('canueven-tried') === '1'; } catch { /* then the short words stand again */ }
  const done = new Set();                                      // the sentences pressed, by their place
  let shown = '', last = { ai: false, code: false };
  const sentences = () => TRY_FIRST[pageLanguage()] ?? TRY_FIRST.en;
  function draw(now = last) {
    last = now;
    const lang = pageLanguage(), list = $('home-sentences');
    if (shown !== lang) {
      shown = lang;
      list.replaceChildren(...sentences().map((text, i) => {
        const li = document.createElement('li'), b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, translate: false });
        b.setAttribute('lang', lang); b.onclick = (e) => { if (!(e?.detail > 1)) press(i); };     // a double click is one press
        li.append(b); return li;
      }));
    }
    // blue is the first sentence not pressed yet; it steps back for the code, for the choice of an AI, and while the code has to be scanned again
    const next = now.ai || now.code || now.scan ? -1 : sentences().findIndex((_, i) => !done.has(i));
    [...list.children].forEach((li, i) => { li.firstElementChild.className = i === next ? 'btn next' : 'btn'; });
    for (const what of ['ai', 'code']) {
      const b = $(`home-${what}`), text = now[what] ? WORDS.hide[what === 'code' && now.noCode ? 'reason' : what] : WORDS[what][tried && !(what === 'code' && now.glasses) ? 1 : 0];      // glasses that are here need no connecting
      if (b.dataset.says !== text) { b.dataset.says = text; b.textContent = text; }
      b.setAttribute('aria-expanded', String(now[what]));
      if (what === 'code') { b.hidden = Boolean(now.scan); b.setAttribute('aria-controls', now.noCode ? 'home-no-code' : 'connect'); }      // the line about the scan has its own button
    }
  }
  function press(i) { done.add(i); draw(); run(sentences()[i]); }
  $('home-ai').onclick = () => open('ai'); $('home-code').onclick = () => open('code');
  return {
    draw,
    /** Something of theirs stands on the display: from now on the two ways say what they are for. */
    worked() { if (tried) return; tried = true; try { localStorage.setItem('canueven-tried', '1'); } catch { /* it holds until the page is closed */ } draw(); },
  };
}
