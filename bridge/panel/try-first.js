// Home while no AI is chosen yet: the display of Try it stands there, with three sentences that need none. A press runs
// the sentence on that display. Two quiet ways lead on, one press each: to the code for the phone, and to choosing an AI.
import { TRY_FIRST } from '../glasses/sayings.js';
import { pageLanguage } from '../glasses/language.js';

export const WORDS = {
  ai: ['Choose an AI', 'Ask it anything: choose an AI'], code: ['Show the code for the phone', 'I have the glasses: connect them'],
  hide: { ai: 'Hide the choice', code: 'Hide the code' },
  why: 'That needs an AI, and none is chosen yet. Choose one here. The sentences above work without.',
};
/** run(text): the sentence on the display. madeFrom(text): what to say to open the app that this wish made before, or ''.
 *  open(what): 'ai' or 'code' is opened, or closed again. */
export function makeTryFirst({ $, run, madeFrom = async () => '', open }) {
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
        b.setAttribute('lang', lang); b.onclick = () => press(i); li.append(b); return li;
      }));
    }
    // blue is the first sentence not pressed yet; it steps back for the code and for the choice of an AI
    const next = now.ai || now.code ? -1 : sentences().findIndex((_, i) => !done.has(i));
    [...list.children].forEach((li, i) => { li.firstElementChild.className = i === next ? 'btn next' : 'btn'; });
    for (const what of ['ai', 'code']) {
      const b = $(`home-${what}`), text = now[what] ? WORDS.hide[what] : WORDS[what][tried ? 1 : 0];
      if (b.dataset.says !== text) { b.dataset.says = text; b.textContent = text; }
      b.setAttribute('aria-expanded', String(now[what]));
    }
  }
  async function press(i) {
    done.add(i); draw();
    const text = sentences()[i];
    run(i === 1 ? (await madeFrom(text).catch(() => '')) || text : text);             // the same wish again opens the app it made, and builds no second one
  }
  $('home-ai').onclick = () => open('ai'); $('home-code').onclick = () => open('code');
  return {
    draw,
    /** Something of theirs stands on the display: from now on the two ways say what they are for. */
    worked() { if (tried) return; tried = true; try { localStorage.setItem('canueven-tried', '1'); } catch { /* it holds until the page is closed */ } draw(); },
  };
}
