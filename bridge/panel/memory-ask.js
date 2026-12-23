// Home asks once whether CanUEven may remember what the person says (the memory itself: features/memory.mjs).
// Only once something can answer, so it never stands before the first answer. It blocks nothing: left alone,
// nothing is remembered. Where the computer has no such address (yet), no card is shown.
export const ASK = 'Shall I remember what you say? It stays on this computer.';
export const LATER = 'Say "forget that", then tap, and the last thing is gone. You can read and delete everything in My things.';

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
    for (const [text, yes] of [['Remember', true], ['No', false]]) buttons.append(make('button', { type: 'button', className: yes ? 'btn' : 'text', textContent: text, onclick: () => answer(yes) }));
    box.replaceChildren(make('p', { className: 'big', textContent: ASK }), make('p', { className: 'small soft', textContent: LATER }), buttons);
    box.hidden = false;
  };
  return async (ready) => {
    if (!ready || looked) return;
    looked = true;
    try { if ((await get('memory-ask'))?.ask === true) show(); } catch { /* no memory here */ }
  };
}
