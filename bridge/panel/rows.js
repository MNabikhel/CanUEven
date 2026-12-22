// Rows for the screens My things and Connectors: a name and one line on the left, one button on the right, and what
// the button opens under it. One row is open at a time. Its button then says Close and stays where it is.
import { pageLanguage } from '../glasses/language.js';

export const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
export const help = (textContent) => make('p', { className: 'help', textContent });

/** A day in the page's language; in English the way this person's browser writes it. */
export const dateOf = (at, how) => new Date(at).toLocaleDateString(pageLanguage() === 'en' ? navigator.languages?.filter((l) => !/^zh/i.test(l)) : pageLanguage(), how);

/** list: a <ul class="rows">. Answers what adds a row to it.
 *  add({ id, name, about, label, spoken, inside, press }): the button opens inside, or, without one, calls press.
 *  mine: true for a name the person or a service gave, which is never translated */
export function makeRows(list) {
  let now = null;                                                         // the row that is open
  return ({ id, name, about = '', label, spoken = '', inside = null, press = null, mine = false }) => {
    const title = make('span', { className: 'title', textContent: name, translate: !mine }), many = make('span', { className: 'many' }), line = make('span', { className: 'about', textContent: about });
    const button = make('button', { type: 'button', className: 'plain small go', textContent: label }), li = make('li', { id }, make('span', { className: 'name' }, title, many), line, button);
    const said = (text) => { if (spoken) button.setAttribute('aria-label', `${text}: ${spoken}`); };
    const row = {
      li, title, line, button, inside, open: false,
      /** The number beside the name; '' when there is nothing. */
      count(text) { many.textContent = text; },
      /** What the button says while the row is closed. */
      call(text) { label = text; if (!row.open) { button.textContent = text; said(text); } },
      show(on, focus = true) {
        if (on && now && now !== row) now.show(false, false);
        row.open = on; now = on ? row : now === row ? null : now;
        inside.hidden = !on; button.textContent = on ? 'Close' : label; button.setAttribute('aria-expanded', String(on)); said(on ? 'Close' : label);
        if (on) row.opened?.();
        if (on && focus) [...inside.querySelectorAll('input, textarea, select, button')].find((e) => e.offsetParent && !e.disabled && !e.classList.contains('sr-only'))?.focus({ preventScroll: true });
        if (!on) row.closed?.();
      },
    };
    said(label);
    if (inside) { inside.id = `${id}-in`; inside.className = 'under'; inside.hidden = true; button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', inside.id); li.append(inside); }
    button.addEventListener('click', () => (inside ? row.show(!row.open) : press(row)));
    list.append(li);
    return row;
  };
}
