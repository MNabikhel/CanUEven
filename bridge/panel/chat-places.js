// The places the chat can open and mark. Each is one element on a screen
// with data-place="...". The page puts those marks on; a place that is not there yet only opens its screen.
// screen: the screen it is on ('' means: whatever screen is open). open: ids of <details> to open as well.
// A <details> around the marked element, or the marked element itself, is opened without being listed.
const on = (screen, names) => Object.fromEntries(names.split(' ').map((name) => [name, { screen }]));
export const PLACES = {
  ...on('home', 'home.model home.connect-help home.trouble'),
  'home.choose': { screen: 'home', reveal: ['home-ai'] },             // closed behind "Choose an AI", while there is something to try without one
  'home.connect': { screen: 'home', reveal: ['scan-code', 'works-code', 'home-code'] },          // closed behind "Show the code for the phone"
  ...on('try', 'home.sayings glasses.virtual'),                       // the sentences and the virtual glasses stand on Try it
  ...on('apps', 'apps.list apps.build apps.building apps.open apps.better'),
  ...on('connectors', 'connect.list connect.add'),
  ...on('settings', 'answers.from answers.cloud answers.key answers.model answers.think hearing.language hearing.chinese hearing.better hearing.pause assistant.may work.iq away.address window.own window.shortcut update'),
  ...on('', 'page.language'),
  // one for each control the map names (chat/map.mjs)
  ...on('', 'menu.open privacy'),
  ...on('home', 'go.home home.start-lm home.get-model home.get-smaller home.one-model home.open-settings home.cannot home.cannot-settings home.way home.build home.running'),
  ...on('try', 'go.try try.ask try.touch try.more try.home'),
  ...on('apps', 'go.apps apps.player-close apps.change apps.undo apps.fix apps.ideas apps.build-start apps.build-get apps.build-cloud apps.build-choose apps.for-computer apps.show-all apps.bring-back apps.computer-games apps.back'),
  ...on('things', 'go.things'),
  ...on('connectors', 'go.connectors connect.calendar connect.seen connect.other connect.program'),
  ...on('settings', 'go.settings answers.key-check answers.key-remove answers.cloud-model answers.lm-start answers.lm-do answers.lm-window answers.token answers.build-goes update.check update.get update.forget work.ok work.via work.server settings.save settings.undo'),
  // a button on a screen: it is marked where it stands, on the screen that holds it
  'home.show-code': { screen: 'home' },
};
// each part of My things stands closed inside the element that is marked
for (const [place, part] of Object.entries({ 'things.notes': 'kept', 'things.cards': 'cards', 'things.talks': 'talks', 'things.papers': 'papers', 'hearing.words': 'words' })) PLACES[place] = { screen: 'things', open: [`things-${part}`] };
// the buttons a note's line sends to stand under the note, lower than the top of the list
PLACES['things.notes'].see = '#things-kept [data-name="delete"]';
PLACES['home.connect-help'] = { screen: 'home', reveal: ['scan-code', 'works-code', 'home-code'] };   // inside the code's block, which a day's Home hides

for (const one of ['lm-get', 'key', 'key-use', 'use-cloud']) PLACES[`home.${one}`] = PLACES['home.choose'];     // parts of that choice
PLACES['apps.builder'] = { screen: 'apps', reveal: 'build-choose' };   // the builder's form opens with its button
PLACES['apps.builder-key'] = { screen: 'apps', reveal: 'build-choose' };   // the builder's form opens with its button
PLACES['apps.builder-model'] = { screen: 'apps', reveal: 'build-choose' };   // the builder's form opens with its button
PLACES['apps.builder-other'] = { screen: 'apps', reveal: 'build-choose' };   // the builder's form opens with its button
PLACES['things.notes-on'] = { screen: 'things', open: ['things-kept'] };
PLACES['things.notes-add'] = { screen: 'things', open: ['things-kept'] };
PLACES['things.notes-find'] = { screen: 'things', open: ['things-kept'] };
PLACES['things.notes-safe'] = { screen: 'things', open: ['things-kept'] };

const WAIT = 50, TRIES = 30;                                   // a screen draws its parts after it opens
const classes = (el) => String(el.className ?? '').split(' ').filter(Boolean);
let marked = null;

export const markedNow = () => marked;
export function unmark() {
  if (marked) marked.className = classes(marked).filter((c) => c !== 'chat-here').join(' ');
  marked = null;
}
const hidden = (el) => { for (let e = el; e; e = e.parentElement) if (e.hidden) return true; return false; };

/** Scrolls to a part that is drawn a moment after its screen. It is only brought into sight: nothing is pressed. */
async function bring(selector, wanted, below) {
  for (let i = 0; i < TRIES && wanted(); i++) {
    const found = document.querySelector(selector);
    if (found && !hidden(found)) {
      if (found.style) found.style.scrollMarginBottom = `${below + 24}px`;
      found.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    await new Promise((r) => { setTimeout(r, WAIT); });
  }
}

/** Opens the screen, then the place on it, scrolls there and marks it. values: what the line said about it
 *  ({ company }, { app }); the marked element gets them as a "chat-show" event. at: the screen that is open.
 *  wanted(): false once there is a newer thing to show, and this one is left. null: only the screen opened. */
export async function show(place, values, go, { at, wanted = () => true, below = 0 } = {}) {
  unmark();
  if (values?.change && values.app && place === 'apps.build') place = 'apps.open';   // a change is asked on the app's own page
  const code = place === 'home.show-code' && document.querySelector('#home-code');
  if (code && !hidden(code)) place = 'home.connect';             // Home while no AI is chosen: its own button opens the code
  const known = Object.hasOwn(PLACES, place) ? PLACES[place] : null;
  if (!known) return null;
  const app = values?.app, now = at?.();
  if (known.screen && (app || now?.screen !== known.screen || now?.app)) go(known.screen, app ? { app } : {});
  const button = [known.reveal ?? []].flat().map((id) => document.querySelector(`#${id}`)).find((b) => b && !hidden(b));
  if (button && button.getAttribute?.('aria-expanded') !== 'true') button.click?.();
  // a cloud service's part of Settings is there once that service is picked. Picking it is the person's own press:
  // until then the choice itself is what is marked
  const pick = values?.company ? () => document.querySelector(`input[value="${['anthropic', 'copilot'].includes(values.company) ? values.company : 'openai'}"]`) : null;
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
  if (known.see) bring(known.see, () => wanted() && marked === el, below);   // not waited for: there may be no note
  if (values && el.dispatchEvent && typeof CustomEvent === 'function') el.dispatchEvent(new CustomEvent('chat-show', { detail: values, bubbles: true }));
  return el;
}
