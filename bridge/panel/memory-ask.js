// Home asks once whether CanUEven may remember what the person says (the memory itself: features/memory.mjs).
// Only once something can answer, so it never stands before the first answer. It blocks nothing: left alone,
// nothing is remembered. Where the computer has no such address (yet), no card is shown.
export const ASK = 'Shall I remember what you say? It stays on this computer.';
export const LATER = 'You can see it, erase it or change this in My things.';

/** get(route) and post(route, data) speak to this computer's own screens. Answers what Home calls with "is it ready". */
export function mountMemoryAsk({ box, get, post, say, make = (tag, props) => Object.assign(document.createElement(tag), props) }) {
  let looked = false, busy = false;
  const answer = async (yes) => {
    if (busy) return;
    busy = true;
    try { await post('memory-answer', { yes }); box.hidden = true; }
    catch (e) { say(e.message); }
    busy = false;
  };
  const show = () => {
    const buttons = make('div', { className: 'buttons' });
    for (const [text, yes] of [['Remember', true], ['No', false]]) buttons.append(make('button', { className: yes ? 'act' : 'link', textContent: text, onclick: () => answer(yes) }));
    box.replaceChildren(make('h2', { textContent: ASK }), make('p', { className: 'help', textContent: LATER }), buttons);
    box.hidden = false;
  };
  return async (ready) => {
    if (!ready || looked) return;
    looked = true;
    try { if ((await get('memory-ask'))?.ask === true) show(); } catch { /* no memory here */ }
  };
}
