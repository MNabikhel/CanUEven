// Words over the whole phone in letters as large as fit, to hold out to somebody. The buttons under
// them are for whoever holds the phone. Everything is set as text, never as HTML.
const STYLE = `
#sheet { position: fixed; inset: 0; z-index: 10; margin: 0; padding: 0; display: flex; flex-direction: column; background: #fff; color: #000; }
#sheet-words { flex: 1; min-height: 0; margin: max(12px, env(safe-area-inset-top)) 16px 8px; overflow: auto; display: flex; flex-direction: column; }
#sheet-words > div { margin: auto 0; }
#sheet-text:lang(ko), #sheet-text.cut { word-break: keep-all; }
#sheet-show { position: fixed; right: 16px; bottom: max(16px, env(safe-area-inset-bottom)); z-index: 9; min-height: 48px; padding: 6px 16px; font: 600 16px system-ui, sans-serif; color: #fff; background: #0a5c2b; border: 1px solid #fff; border-radius: 8px; }
#sheet-text { margin: 0; font-weight: 600; line-height: 1.25; white-space: pre-wrap; }
#sheet-sound { margin: .4em 0 0; font-size: 20px; line-height: 1.4; color: #333; }
#sheet.on #sheet-text::before { content: ""; display: inline-block; width: .5em; height: .5em; margin-inline-end: .3em; border-radius: 50%; background: #c00; }
#sheet.around #sheet-words { transform: rotate(180deg); }
#sheet-foot { border-top: 1px solid #bbb; padding: 10px 12px max(10px, env(safe-area-inset-bottom)); display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; background: #f3f3f3; }
#sheet-note { margin: 0; font: 16px system-ui, sans-serif; }
#sheet-foot div { display: flex; gap: 8px; }
#sheet button { flex: 1; min-width: 0; min-height: 48px; padding: 6px 10px; font: 16px system-ui, sans-serif; color: #000; background: #fff; border: 1px solid #666; border-radius: 8px; }
#sheet #sheet-talk { flex: 2; font-weight: 600; color: #fff; background: #0a5c2b; border-color: #0a5c2b; }
#sheet input { flex: 2; min-width: 0; min-height: 48px; box-sizing: border-box; padding: 6px 10px; font: 16px system-ui, sans-serif; color: #000; background: #fff; border: 1px solid #666; border-radius: 8px; }
#sheet button:focus-visible, #sheet input:focus-visible { outline: 3px solid #06c; outline-offset: 1px; }
@media (max-height: 460px) and (min-width: 560px) { #sheet-foot { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (forced-colors: active) { #sheet.on #sheet-text::before { background: CanvasText; } }`;
const LARGEST = 160, SMALLEST = 22;        // pixels

/** makeSheet({ tap, typed }) -> sheet(what). what: { language, text, sound, quiet, on, talk, type, labels }
 *    text in this language, sound under it in small letters; quiet: not larger than an introduction needs
 *    on: a red dot, the microphone is on; talk: the words on the button that does what a tap does, '' while it does
 *    nothing, null where there is no microphone
 *    parts: the text in pieces; a line ends between two of them, not inside a word
 *    type: [{ side, name }], a button for each of the two who may have typed; or null: away with it.
 *  sheet.note(text): something for whoever holds the phone, above the buttons until the next sheet. */
export function makeSheet({ tap, typed, doc = document, win = window }) {
  let root = null, el = null, hidden = '', last = null, before = null, covered = [];
  const make = (tag, id, props = {}) => Object.assign(doc.createElement(tag), id ? { id } : {}, props);
  function build() {
    doc.head.append(make('style', '', { textContent: STYLE }));
    root = make('section', 'sheet', { hidden: true });
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    el = {
      words: make('div', 'sheet-words'), inner: make('div', ''), text: make('p', 'sheet-text'), sound: make('p', 'sheet-sound'), foot: make('div', 'sheet-foot'),
      note: make('p', 'sheet-note', { hidden: true }), keys: make('div', ''), talk: make('button', 'sheet-talk'), turn: make('button', 'sheet-turn'), hide: make('button', 'sheet-hide'),
      show: make('button', 'sheet-show', { hidden: true }), typing: make('div', ''), box: make('input', 'sheet-box', { type: 'text', autocomplete: 'off', maxLength: 500 }),
    };
    el.text.setAttribute('aria-live', 'polite'); el.note.setAttribute('role', 'status');
    el.sides = [0, 1].map((n) => make('button', `sheet-side-${n}`));
    el.inner.append(el.text, el.sound); el.words.append(el.inner);
    el.keys.append(el.talk, el.turn, el.hide); el.typing.append(el.box, ...el.sides); el.foot.append(el.note, el.typing, el.keys);
    root.append(el.words, el.foot); doc.body.append(root, el.show);
    el.talk.onclick = () => tap();
    el.turn.onclick = () => { root.classList.toggle('around'); el.turn.setAttribute('aria-pressed', String(root.classList.contains('around'))); };
    el.hide.onclick = () => { hidden = last.text; put(false); el.show.hidden = false; el.show.focus(); };           // until there is something new to show
    el.show.onclick = () => { hidden = ''; put(true); fit(); };
    // who typed it is asked only when something is typed: before that they look like a choice of language
    el.box.oninput = sides;
    el.sides.forEach((b, n) => { b.onclick = () => { if (typed(el.box.value, last.type[n].side)) { el.box.value = ''; sides(); el.box.focus(); } }; });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape') el.hide.onclick(); });
    win.addEventListener('resize', fit);
  }
  const sides = () => { for (const b of el.sides) b.hidden = !el.box.value.trim(); };
  /** Sets the words, with the places where a line may end when the pieces are known. */
  function write(text, parts) {
    const known = parts?.length > 1 && parts.map((p) => p.text).join('') === text;
    el.text.classList.toggle('cut', known);
    if (el.text.textContent === text) return;
    el.text.textContent = known ? '' : text;
    if (known) for (const p of parts) el.text.append(p.text, make('wbr', ''));
  }
  /** The largest letters with which no word is broken and nothing has to be scrolled. */
  function fit() {
    if (!root || root.hidden) return;
    let low = SMALLEST, high = last.quiet ? 34 : LARGEST;
    el.text.style.overflowWrap = 'normal';
    const fits = (px) => { el.text.style.fontSize = `${px}px`; return el.inner.scrollHeight <= el.words.clientHeight && el.text.scrollWidth <= el.words.clientWidth; };
    while (low < high) { const middle = Math.ceil((low + high) / 2); if (fits(middle)) low = middle; else high = middle - 1; }
    if (!fits(low)) el.text.style.overflowWrap = 'anywhere';
  }
  function put(on) {
    if (on === !root.hidden) return;
    root.hidden = !on; if (on) el.show.hidden = true;
    if (on) before = doc.activeElement;
    // the page underneath is out of the keyboard's and a screen reader's reach; what it announces is still heard
    if (on) covered = [...(doc.body.children ?? [])].filter((c) => c !== root && c !== el.show && !c.inert && c.id !== 'say' && !c.hasAttribute?.('aria-live'));
    for (const c of covered) c.inert = on;
    if (on) (el.talk.hidden || el.talk.disabled ? el.hide : el.talk).focus(); else before?.focus?.();
  }
  function sheet(what) {
    note('');
    if (!what) { hidden = ''; last = null; if (root) { el.show.hidden = true; el.box.value = ''; root.classList.remove('around'); el.turn.setAttribute('aria-pressed', 'false'); el.text.textContent = el.sound.textContent = ''; put(false); } return; }
    if (!root) build();
    const { language, text, sound = '', parts = null, on = false, talk = '', type = [], labels } = last = what;
    if (text === '...' && hidden) hidden = text;                           // work in progress does not bring it back
    write(text, parts); sides();
    el.text.lang = language; el.text.dir = 'auto'; el.sound.textContent = sound; el.sound.hidden = !sound; el.sound.lang = '';
    root.classList.toggle('on', on);
    root.setAttribute('aria-label', labels.sheet);
    el.talk.textContent = talk || '...'; el.talk.disabled = !talk; el.talk.hidden = talk === null;
    el.turn.textContent = labels.turn; el.hide.textContent = labels.hide; el.show.textContent = labels.back;
    el.box.placeholder = labels.type; el.box.setAttribute('aria-label', labels.type);
    el.sides.forEach((b, n) => { b.disabled = !type[n]; if (type[n]) b.textContent = type[n].name; });
    if (text !== hidden) { hidden = ''; put(true); fit(); }
  }
  function note(text) { if (!root || el.note.textContent === text) return; el.note.textContent = text; el.note.hidden = !text; fit(); }
  return Object.assign(sheet, { note });
}
