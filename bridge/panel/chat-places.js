// The places the chat can open and mark (docs/lanes/chat/design.md, 4.6). Each is one element on a screen
// with data-place="...". The page puts those marks on; a place that is not there yet only opens its screen.
// screen: the screen it is on ('' means: whatever screen is open). open: ids of <details> to open as well.
// A <details> around the marked element, or the marked element itself, is opened without being listed.
const on = (screen, names) => Object.fromEntries(names.split(' ').map((name) => [name, { screen }]));
export const PLACES = {
  ...on('home', 'home.choose home.model home.connect-help home.trouble'),
  'home.connect': { screen: 'home', reveal: 'works-code' },          // closed behind "Show the code for the phone"
  ...on('try', 'home.sayings glasses.virtual'),                       // the sentences and the virtual glasses stand on Try it
  ...on('apps', 'apps.list apps.build apps.building apps.open apps.better'),
  ...on('things', 'things.notes things.cards things.talks things.papers hearing.words'),
  ...on('connectors', 'connect.list connect.add'),
  ...on('settings', 'answers.from answers.cloud answers.key answers.model answers.think hearing.language hearing.chinese hearing.better hearing.pause assistant.may work.iq away.address window.own window.shortcut update'),
  ...on('', 'page.language'),
};
PLACES['home.connect-help'] = { screen: 'home', reveal: 'works-code' };   // inside the code's block, which a day's Home hides

const WAIT = 50, TRIES = 30;                                   // a screen draws its parts after it opens
const classes = (el) => String(el.className ?? '').split(' ').filter(Boolean);
let marked = null;

export const markedNow = () => marked;
export function unmark() {
  if (marked) marked.className = classes(marked).filter((c) => c !== 'chat-here').join(' ');
  marked = null;
}
const hidden = (el) => { for (let e = el; e; e = e.parentElement) if (e.hidden) return true; return false; };

/** Opens the screen, then the place on it, scrolls there and marks it. values: what the line said about it
 *  ({ company }, { app }); the marked element gets them as a "chat-show" event. at: the screen that is open.
 *  wanted(): false once there is a newer thing to show, and this one is left. null: only the screen opened. */
export async function show(place, values, go, { at, wanted = () => true, below = 0 } = {}) {
  unmark();
  const known = Object.hasOwn(PLACES, place) ? PLACES[place] : null;
  if (!known) return null;
  const app = values?.app, now = at?.();
  if (known.screen && (app || now?.screen !== known.screen || now?.app)) go(known.screen, app ? { app } : {});
  const button = known.reveal ? document.querySelector(`#${known.reveal}`) : null;
  if (button && !button.hidden && button.getAttribute?.('aria-expanded') !== 'true') button.click?.();
  // a cloud service's part of Settings is there once that service is picked. Picking it is the person's own press:
  // until then the choice itself is what is marked
  const pick = values?.company ? () => document.querySelector(`input[value="${values.company === 'anthropic' ? 'anthropic' : 'openai'}"]`) : null;
  let el = null;
  for (let i = 0; i < TRIES; i++) {
    if (!wanted()) return null;
    const choice = pick?.();
    const found = choice && !choice.checked ? choice.parentElement : document.querySelector(`[data-place="${place}"]`);
    if (found) {
      for (const id of known.open ?? []) { const d = document.querySelector(`#${id}`); if (d) d.open = true; }
      for (let e = found; e; e = e.parentElement) if (String(e.tagName ?? e.tag).toLowerCase() === 'details') e.open = true;
      if (!hidden(found)) { el = found; break; }
    }
    await new Promise((r) => { setTimeout(r, WAIT); });
  }
  if (!el || !wanted()) return null;
  unmark();
  marked = el;
  el.className = [...classes(el), 'chat-here'].join(' ');
  if (el.style) { el.style.scrollMarginTop = '40px'; el.style.scrollMarginBottom = `${below + 24}px`; }
  el.scrollIntoView?.({ block: 'nearest' });
  if (values && el.dispatchEvent && typeof CustomEvent === 'function') el.dispatchEvent(new CustomEvent('chat-show', { detail: values, bubbles: true }));
  return el;
}
