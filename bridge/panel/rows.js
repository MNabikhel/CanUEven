// The closed lines of the screens My things and Connectors (details and summary), and the few parts both are made of.
// One line of a list is open at a time. The keyboard stays on a line that was opened.
import { pageLanguage } from '../glasses/language.js';

export const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
export const help = (textContent) => make('p', { className: 'small soft', textContent });

/** The one kind of button: grey, or with next the one that means "do this next". */
export const press = (textContent, does, next = false, label = '') => {
  const b = make('button', { type: 'button', className: next ? 'btn next' : 'btn', textContent });
  if (label) b.setAttribute('aria-label', label);
  if (does) b.addEventListener('click', does);
  return b;
};

/** The browser asks before the page is closed or loaded again while unsaved() says something would be lost. */
export const askBeforeLeaving = (unsaved) => addEventListener('beforeunload', (e) => { if (unsaved()) { e.preventDefault(); e.returnValue = ''; } });

/** The sign that a line opens: it turns when the line is open. */
export function chevron() {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS?.(ns, 'svg');
  if (!svg) return make('span');                                          // a page of stand-ins in a check
  for (const [name, value] of [['class', 'i turn'], ['viewBox', '0 0 20 20'], ['aria-hidden', 'true']]) svg.setAttribute(name, value);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M5.5 8l4.5 4.5L14.5 8');
  svg.append(path);
  return svg;
}

/** A day in the page's language; in English the way this person's browser writes it. */
export const dateOf = (at, how) => new Date(at).toLocaleDateString(pageLanguage() === 'en' ? navigator.languages?.filter((l) => !/^zh/i.test(l)) : pageLanguage(), how);

/** list: an element that holds the lines. group: the name the lines share. wide: the words about a line stand beside
 *  its name (My things), not under it (the services of Connectors). Answers what adds a line.
 *  add({ id, name, about, inside, mine }): inside is what the line opens to.
 *  mine: true for a name the person or a service gave, which is never translated */
export function makeRows(list, { group = 'line', wide = false } = {}) {
  let now = null;                                                         // the line that is open
  return ({ id, name, about = '', inside, mine = false }) => {
    const title = make('span', { className: 'title', textContent: name, translate: !mine }), line = make(wide ? 'span' : 'small', { className: 'about', textContent: about }), many = make('span', { className: 'many' });
    const summary = make('summary', {}, wide ? title : make('span', {}, title, line), make('span', {}, ...(wide ? [line] : []), many, chevron()));
    const details = make('details', { id }, summary, inside);
    details.setAttribute('name', group);
    const li = make('li', {}, details);
    inside.id = `${id}-in`; inside.className = 'in arrive';
    const row = {
      li, details, title, line, inside, open: false,
      /** How it stands: a number, or "Off"; '' when there is nothing. */
      count(text) { many.textContent = text; },
      show(on, focus = true) {
        details.open = on; sync(on);
        if (on && focus) [...inside.querySelectorAll('input, textarea, select, button')].find((e) => e.offsetParent && !e.disabled && !e.classList.contains('sr-only'))?.focus({ preventScroll: true });
      },
    };
    function sync(on) {
      if (row.open === on) return;
      row.open = on;
      if (on) { if (now && now !== row) now.show(false, false); now = row; row.opened?.(); } else { if (now === row) now = null; row.closed?.(); }
    }
    details.addEventListener('toggle', () => sync(Boolean(details.open)));
    list.append(li);
    return row;
  };
}
