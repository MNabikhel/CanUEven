// My things: what the wearer asked CanUEven to keep (features/kept.mjs). Switch it on, see it,
// search it, change it, delete it. Everything is put on the page as text, never as HTML.
import { dayOf } from '../glasses/kept.js';
import { pageLanguage } from '../glasses/language.js';
import { make } from './rows.js';

export default {
  id: 'kept',
  name: 'Notes', about: 'Things you ask it to remember',
  mount(box, { get, post, say, shown, count, call }) {
    let kept = null, find = '', editing = '', draft = '', asking = '', busy = false;   // asking: the id, or 'all', whose Delete waits for a yes

    const tick = make('input', { type: 'checkbox', id: 'kept-on' });
    const onHelp = make('p', { className: 'help', id: 'kept-on-help' });
    const safe = make('input', { type: 'checkbox', id: 'kept-encrypted' });
    const safeRow = make('div', {}, make('label', { className: 'tick', style: 'margin-top:12px' }, safe, make('span', { textContent: 'Show it only over an encrypted connection' })),
      make('p', { className: 'help', textContent: 'On ordinary Wi-Fi, what you ask to see again travels to the phone unencrypted, as answers do. With this ticked, the glasses show it only when the phone is connected "From anywhere".' }));
    const fresh = make('textarea', { id: 'kept-new', rows: 2, placeholder: 'My locker is number 112' });
    const addButton = make('button', { type: 'button', className: 'act', id: 'kept-add', textContent: 'Keep it' });
    const adder = make('div', {}, make('label', { className: 'field', htmlFor: 'kept-new', textContent: 'Write something to keep' }), fresh, make('div', { className: 'buttons' }, addButton));
    const search = make('input', { type: 'text', id: 'kept-find', autocomplete: 'off', placeholder: 'A name or a word' });
    const searcher = make('div', {}, make('label', { className: 'field', htmlFor: 'kept-find', textContent: 'Search what is kept' }), search);
    const list = make('ul', { className: 'apps', id: 'kept-list' });
    const none = make('p', { className: 'help', id: 'kept-none' });
    const all = make('div', { className: 'buttons', id: 'kept-all' });
    const note = make('p', { className: 'note', id: 'kept-note', hidden: true });
    const where = make('p', { className: 'help', id: 'kept-where' });
    list.style.marginTop = '14px'; where.style.overflowWrap = 'anywhere';
    const example = make('p', { className: 'help', textContent: 'Say "remember that I parked on level 3, row F" to the glasses. Later ask "where did I park?"' });
    box.append(make('label', { className: 'tick', style: 'margin-top:12px' }, tick, make('span', {}, make('b', { textContent: 'Keep what I ask it to keep' }))), onHelp, make('p', { className: 'help', textContent: 'The glasses show the words first, and a tap keeps them. Anyone who can use your account on this computer can read what is kept, so do not keep passwords or card numbers. No AI model is shown what is kept.' }), example, safeRow, note, adder, searcher, list, none, all,
      make('details', {}, make('summary', { textContent: 'Where is it kept?' }), where));

    const tell = (text, bad = false) => { note.hidden = !text; note.textContent = text; note.className = bad ? 'note bad' : 'note good'; if (text) say(text); };
    /** One thing at a time; then the list as the computer has it. */
    async function act(route, body, done = '') {
      if (busy) return false;
      busy = true;
      let good = false;
      try { await post(route, body); good = true; asking = ''; tell(done); } catch (e) { tell(e.message, true); }
      busy = false;
      await load();
      return good;
    }
    async function load() {
      try { kept = await get('kept'); } catch (e) { kept = null; tell(e.message, true); }
      draw();
    }
    const button = (textContent, className, press, label) => { const b = make('button', { type: 'button', className: `${className} small`, textContent }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', press); return b; };
    /** The keyboard goes on from the button that took the place of the one pressed. */
    const focusOn = (id, name) => { const b = list.querySelector(`[data-id="${id}"] [data-name="${name}"]`) ?? search; b.focus(); };
    const named = (b, name) => { b.dataset.name = name; return b; };

    function row(item) {
      const title = make('div', { className: 'title', textContent: item.text, translate: false, style: 'white-space:pre-wrap;font-weight:400' });
      const day = (at) => dayOf(at, Date.now(), pageLanguage());
      const about = [item.kind === 'answer' ? `From the AI, kept ${day(item.at)}.` : `Kept ${day(item.at)}.`, ...(item.changed ? [' ', `Changed ${day(item.changed)}.`] : []), ...(item.question ? [' ', 'You asked:', ' ', make('span', { textContent: item.question, translate: false })] : [])];
      const li = make('li', {}, title, make('div', { className: 'detail' }, ...about));
      li.dataset.id = item.id;
      const buttons = make('div', { className: 'row-buttons' }), short = item.text.length > 40 ? `${item.text.slice(0, 40)}...` : item.text;
      if (editing === item.id) {
        const field = make('textarea', { value: draft, rows: Math.min(10, Math.ceil(item.text.length / 50) + 1)});
        field.setAttribute('aria-label', 'Change the words'); field.dataset.name = 'field';
        title.replaceWith(field);
        const stop = () => { editing = ''; draw(); focusOn(item.id, 'change'); };
        const save = async () => {
          if (busy) return;
          editing = '';
          if (await act('kept-save', { id: item.id, text: draft }, 'Changed.')) return focusOn(item.id, 'change');
          if (kept && !kept.items.some((i) => i.id === item.id)) {          // deleted in another window: the words go to the box for new things
            if (!fresh.value.trim()) fresh.value = draft;
            draw(); fresh.focus(); return undefined;
          }
          editing = item.id; draw(); focusOn(item.id, 'field');            // the words stay in the box, to try again
        };
        field.addEventListener('input', () => { draft = field.value; });
        field.addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });
        buttons.append(button('Save', 'act', save), button('Cancel', 'plain', stop));
      } else if (asking === item.id) {
        li.querySelector('.detail').textContent = "Delete it for good? It can't be brought back.";
        buttons.append(button('Delete', 'plain', async () => { if (await act('kept-delete', { id: item.id }, 'Deleted.')) search.focus(); }, `Delete for good: ${short}`), named(button('Keep it', 'act', () => { asking = ''; draw(); focusOn(item.id, 'delete'); }), 'keep'));
      } else {
        buttons.append(named(button('Change', 'plain', () => { editing = item.id; draft = item.text; asking = ''; draw(); focusOn(item.id, 'field'); }, `Change: ${short}`), 'change'),
          named(button('Delete', 'plain', () => { asking = item.id; editing = ''; draw(); focusOn(item.id, 'keep'); }, `Delete: ${short}`), 'delete'));
      }
      li.append(buttons);
      return li;
    }

    function draw() {
      const items = kept?.items ?? [], wanted = find.toLowerCase().split(/\s+/).filter(Boolean);
      const some = items.filter((i) => { const t = `${i.text} ${i.question ?? ''} ${dayOf(i.at, Date.now(), pageLanguage())}`.toLowerCase(); return wanted.every((x) => t.includes(x)); });
      tick.checked = Boolean(kept?.on); tick.disabled = !kept;
      onHelp.textContent = !kept ? '' : kept.on ? 'On. Nothing is kept without your tap on the glasses, or your click here.'
        : items.length ? 'Off. The glasses keep nothing new and do not show what is below.' : 'Off. The glasses keep nothing.';
      safe.checked = Boolean(kept?.encryptedOnly); safeRow.hidden = example.hidden = !kept?.on;
      adder.hidden = !kept?.on; searcher.hidden = items.length < 2;
      list.replaceChildren(...some.map(row));
      none.hidden = !kept || some.length > 0 || (!kept.on && !items.length);
      none.textContent = items.length ? 'Nothing here has those words.' : 'Nothing is kept yet.';
      all.hidden = !items.length;
      if (asking === 'all') {
        const keep = button('Keep them', 'act', () => { asking = ''; draw(); all.querySelector('button').focus(); });
        all.replaceChildren(make('span', { textContent: items.length === 1 ? 'Delete 1 thing for good?' : `Delete ${items.length} things for good?` }), button('Delete everything', 'plain', async () => { find = search.value = ''; if (await act('kept-delete-all', {}, 'Everything is deleted.')) tick.focus(); }), keep);
        keep.focus();
      } else all.replaceChildren(button(`Delete everything (${items.length})`, 'plain', () => { asking = 'all'; editing = ''; draw(); }));
      where.replaceChildren(...(kept ? ['In one plain file on this computer:', ' ', make('span', { textContent: kept.file, translate: false })] : []));
      count(items.length ? `${items.length}${kept.on ? '' : ', switched off'}` : ''); call(!kept || kept.on ? 'Open' : 'Switch on');
    }

    tick.addEventListener('change', () => act('kept-switch', { on: tick.checked }, tick.checked ? 'Switched on.' : 'Switched off. What was kept is still here until you delete it.'));
    safe.addEventListener('change', () => act('kept-switch', { encryptedOnly: safe.checked }, safe.checked ? 'What is kept is shown only over an encrypted connection.' : 'What is kept is shown over any connection.'));
    addButton.addEventListener('click', async () => { if (await act('kept-save', { text: fresh.value }, 'Kept.')) fresh.value = ''; fresh.focus(); });
    search.addEventListener('input', () => { find = search.value; draw(); });
    shown(() => { asking = ''; if (!editing) { tell(''); load(); } });
  },
};
