// My things: what the wearer asked CanUEven to keep (features/kept.mjs). Switch it on, see it,
// search it, change it, delete it. Everything is put on the page as text, never as HTML.
import { dayOf } from '../glasses/kept.js';
import { pageLanguage } from '../glasses/language.js';
import { make, askBeforeLeaving } from './rows.js';

const LOOK_MS = 5000;                                                       // a note can be kept from the glasses while this is open
const SEARCH_OVER = 5;                                                      // a short list is read at a glance

export default {
  id: 'kept',
  name: 'Notes', about: 'Things you ask it to remember',
  mount(box, { get, post, say, shown, count, every = LOOK_MS }) {
    let kept = null, find = '', editing = '', draft = '', asking = '', busy = false, began = '';   // asking: the id, or 'all', whose Delete waits for a yes

    const tick = make('input', { type: 'checkbox', id: 'kept-on' }), tickText = make('span');
    const onHelp = make('p', { className: 'small soft', id: 'kept-on-help' });
    const safe = make('input', { type: 'checkbox', id: 'kept-encrypted' });
    const safeRow = make('div', {}, make('label', { className: 'option' }, safe, make('span', { textContent: 'Show it only over an encrypted connection' })),
      make('p', { className: 'small soft', textContent: 'On the same Wi-Fi, someone who tampers with the network could read what you ask to see again, as they could any answer. With this ticked, the glasses show it only when the phone is connected "From anywhere".' }));
    const fresh = make('textarea', { id: 'kept-new', rows: 2, placeholder: 'My locker is number 112' });
    const addButton = make('button', { type: 'button', className: 'btn', id: 'kept-add', textContent: 'Keep it' });
    const adder = make('div', {}, make('label', { className: 'small soft over', htmlFor: 'kept-new', textContent: 'Write something to keep' }), make('div', { className: 'field tall' }, fresh, addButton));
    const search = make('input', { type: 'text', id: 'kept-find', autocomplete: 'off', placeholder: 'A name or a word' });
    const searcher = make('div', {}, make('label', { className: 'small soft over', htmlFor: 'kept-find', textContent: 'Search what is kept' }), make('div', { className: 'field plain' }, search));
    const list = make('ul', { className: 'things', id: 'kept-list' });
    const none = make('p', { className: 'small soft', id: 'kept-none' });
    const all = make('div', { className: 'buttons', id: 'kept-all' });
    const note = make('p', { className: 'note', id: 'kept-note', hidden: true });
    const example = make('p', { className: 'small soft', textContent: 'Say "remember that I parked on level 3, row F" to the glasses. Later ask "where did I park?"' });
    // what to know before switching it on, with the tick in it
    const care = make('div', { className: 'care' }, make('p', { textContent: 'What you ask it to remember, and reminders for another day, are kept in a file on this computer.' }), make('p', { textContent: 'The glasses show the words first, and a tap keeps them. Anyone who can use your account on this computer can read what is kept, so do not keep passwords or card numbers. No AI model is shown what is kept.' }), make('label', { className: 'option' }, tick, tickText));
    box.append(care, onHelp, example, safeRow, note, adder, searcher, list, none, all);
    /** Where the keyboard goes when what it was on is gone. */
    const rest = () => (!searcher.hidden ? search : !adder.hidden ? fresh : tick);

    const tell = (text, bad = false) => { note.hidden = !text; note.textContent = text; note.className = bad ? 'note bad' : 'note good'; if (text) say(text); };
    /** A change to kept words that Save has not taken. */
    const changedWords = () => { const item = kept?.items.find((i) => i.id === editing); return Boolean(item) && draft !== item.text; };
    /** One thing at a time; then the list as the computer has it. */
    async function act(route, body, done = '') {
      if (busy) return false;
      busy = true;
      let good = false;
      try { const got = await post(route, body); good = true; asking = ''; tell(typeof done === 'function' ? done(got) : done); } catch (e) { tell(e.message, true); }
      busy = false;
      await load();
      return good;
    }
    async function load() {
      try { kept = await get('kept'); } catch (e) { kept = null; tell(e.message, true); }
      draw();
    }
    /** What was kept, changed or deleted elsewhere is shown too, but never under somebody's hands. */
    async function lookAgain() {
      const free = () => globalThis.document?.hidden === false && kept && !busy && !editing && !asking && box.getClientRects().length > 0 && ![list, all, searcher].some((e) => e.contains(document.activeElement));
      if (!free()) return;
      const got = await get('kept').catch(() => null);
      if (got && free() && JSON.stringify(got) !== JSON.stringify(kept)) { kept = got; draw(); }
    }
    if (every) setInterval(lookAgain, every)?.unref?.();
    const button = (textContent, press, label) => { const b = make('button', { type: 'button', className: 'btn', textContent }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', press); return b; };
    /** The keyboard goes on from the button that took the place of the one pressed. */
    const elsewhere = () => rest();                // of the three, one that is there
    const focusOn = (id, name) => { const b = list.querySelector(`[data-id="${id}"] [data-name="${name}"]`) ?? elsewhere(); b.focus(); };
    /** Escape on a question about deleting is its "Keep". */
    const escapes = (el, keep) => el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); keep(); } });
    const askedIn = (group, question, id) => { question.id = id; group.setAttribute('role', 'group'); group.setAttribute('aria-labelledby', id); };
    const named = (b, name) => { b.dataset.name = name; return b; };

    function row(item) {
      const title = make('div', { className: 'title kept-text', textContent: item.text, translate: false });
      const day = (at) => dayOf(at, Date.now(), pageLanguage());
      const about = [item.kind === 'answer' ? `From the AI, kept ${day(item.at)}.` : `Kept ${day(item.at)}.`, ...(item.changed ? [' ', `Changed ${day(item.changed)}.`] : []), ...(item.question ? [' ', 'You asked:', ' ', make('span', { textContent: item.question, translate: false })] : [])];
      const li = make('li', {}, title, make('div', { className: 'small soft detail' }, ...about));
      li.dataset.id = item.id;
      const buttons = make('div', { className: 'buttons' }), short = item.text.length > 40 ? `${item.text.slice(0, 40)}...` : item.text;
      if (editing === item.id) {
        const field = make('textarea', { value: draft, rows: Math.min(10, Math.ceil(item.text.length / 50) + 1)});
        field.setAttribute('aria-label', 'Change the words'); field.dataset.name = 'field';
        const frame = make('div', { className: 'field tall plain' }, field);
        title.replaceWith(frame);
        const stop = () => { editing = ''; draw(); focusOn(item.id, 'change'); };
        const save = async () => {
          if (busy) return;
          editing = '';
          if (await act('kept-save', { id: item.id, text: draft, was: began }, 'Changed.')) return focusOn(item.id, 'change');
          if (kept && !kept.items.some((i) => i.id === item.id)) {          // deleted in another window: the words go to the box for new things
            if (!fresh.value.trim()) fresh.value = draft;
            draw(); fresh.focus(); return undefined;
          }
          editing = item.id; draw(); focusOn(item.id, 'field');            // the words stay in the box, to try again
        };
        field.addEventListener('input', () => { draft = field.value; });
        field.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing) stop(); });
        buttons.append(button('Save', save), button('Cancel', stop));
      } else if (asking === item.id) {
        const question = li.querySelector('.detail'), keep = () => { asking = ''; draw(); focusOn(item.id, 'delete'); };
        question.textContent = "Delete it for good? It can't be brought back.";
        askedIn(buttons, question, 'kept-asked'); escapes(buttons, keep);
        buttons.append(button('Delete', async () => { if (await act('kept-delete', { id: item.id }, 'Deleted.')) elsewhere().focus(); }, `Delete for good: ${short}`), named(button('Keep it', keep), 'keep'));
      } else {
        const go = () => { editing = item.id; draft = began = item.text; asking = ''; draw(); focusOn(item.id, 'field'); };
        const change = button('Change', () => {
          if (!changedWords()) return go();
          // another one's change would be lost: asked where the buttons were
          const before = [...buttons.childNodes], stay = button('Keep it', () => { buttons.replaceChildren(...before); change.focus(); });
          buttons.replaceChildren(make('span', { textContent: 'Lose your other change?' }), button('Throw it away', (e) => { if (e?.detail > 1) return; go(); }), stay);
          stay.focus(); say('Lose your other change?');
        }, `Change: ${short}`);
        buttons.append(named(change, 'change'),
          named(button('Delete', () => { asking = item.id; draw(); focusOn(item.id, 'keep'); }, `Delete: ${short}`), 'delete'));
      }
      li.append(buttons);
      return li;
    }

    function draw() {
      const items = kept?.items ?? [];
      if (items.length <= SEARCH_OVER) find = search.value = '';            // no box to search in: nothing is left out unseen
      const wanted = find.toLowerCase().split(/\s+/).filter(Boolean);
      const some = items.filter((i) => { const t = `${i.text} ${i.question ?? ''} ${dayOf(i.at, Date.now(), pageLanguage())}`.toLowerCase(); return wanted.every((x) => t.includes(x)); });
      tick.checked = Boolean(kept?.on); tick.disabled = !kept;
      tickText.textContent = kept?.on ? 'Keep what I ask it to keep' : 'I understand. Switch notes on.';
      onHelp.hidden = !kept || kept.on || !items.length;
      onHelp.textContent = 'Off. The glasses keep nothing new and do not show what is below.';
      safe.checked = Boolean(kept?.encryptedOnly); safeRow.hidden = example.hidden = !kept?.on;
      adder.hidden = !kept?.on; searcher.hidden = items.length <= SEARCH_OVER;
      list.replaceChildren(...some.map(row));
      none.hidden = !kept || some.length > 0 || (!kept.on && !items.length);
      none.textContent = items.length ? 'Nothing here has those words.' : 'Nothing is kept yet.';
      all.hidden = items.length < 2;
      if (asking === 'all') {
        const back = () => { asking = ''; draw(); all.querySelector('button').focus(); }, keep = button('Keep them', back);
        const question = make('span', { textContent: items.length === 1 ? 'Delete 1 thing for good?' : `Delete ${items.length} things for good?` }), group = make('div', { className: 'buttons' }, question, button('Delete all', async () => { find = search.value = ''; if (await act('kept-delete-all', { ids: items.map((i) => i.id) }, (got) => (got?.left ? 'What you saw is deleted. Something was kept since then, and it is still here.' : 'Everything is deleted.'))) { editing = ''; tick.focus(); } }), keep);
        askedIn(group, question, 'kept-asked'); escapes(group, back);
        all.replaceChildren(group);
        keep.focus();
      } else all.replaceChildren(button('Delete all notes', () => { asking = 'all'; draw(); }));
      count(!kept ? '' : kept.on ? items.length || '' : items.length ? `${items.length}, switched off` : 'Off');
    }

    tick.addEventListener('change', () => act('kept-switch', { on: tick.checked }, tick.checked ? 'Switched on.' : 'Switched off. What was kept is still here until you delete it.'));
    safe.addEventListener('change', () => act('kept-switch', { encryptedOnly: safe.checked }, safe.checked ? 'What is kept is shown only over an encrypted connection.' : 'What is kept is shown over any connection.'));
    addButton.addEventListener('click', async () => { if (await act('kept-save', { text: fresh.value }, 'Kept.')) fresh.value = ''; fresh.focus(); });
    search.addEventListener('input', () => { find = search.value; draw(); });
    askBeforeLeaving(() => Boolean(fresh.value.trim()) || changedWords());
    shown(() => { asking = ''; if (!editing) { tell(''); load(); } });
  },
};
