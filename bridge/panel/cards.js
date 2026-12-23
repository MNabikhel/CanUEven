// My things: the flash cards that are kept on this computer. See, change, add and delete them.
import { make as el, dateOf, press, chevron, askBeforeLeaving } from './rows.js';

export default {
  id: 'cards', name: 'Flash cards', about: 'Practise what you want to know',
  mount(box, { get, post, say, shown, count }) {
    const button = (text, onclick) => press(text, onclick);
    const list = el('div'), note = el('p', { className: 'note', role: 'status', hidden: true });   // every sentence of it is read out
    const title = el('input', { type: 'text', id: 'cards-title', maxLength: 60, placeholder: 'Spanish words' });
    const text = el('textarea', { id: 'cards-text', rows: 8, placeholder: 'gato = cat\nperro = dog' });
    let editing = '', sets = [], today = '', before = '';
    let opened = null;                                                     // the set in the form, as it was when the form got it
    /** Something in the form that no Save has taken. */
    const unsaved = () => JSON.stringify([title.value, text.value]) !== before;
    const heading = el('h3'), save = button('Save cards', keep), cancel = button('Cancel', () => { edit(null); open(false); write.focus(); });
    const form = el('div', { hidden: true }, heading, el('label', { className: 'small soft over', htmlFor: 'cards-title', textContent: 'Name' }), el('div', { className: 'field plain' }, title),
      el('label', { className: 'small soft over', htmlFor: 'cards-text', textContent: 'Cards, one on each line, as: word = meaning' }), el('div', { className: 'field plain tall' }, text), el('div', { className: 'buttons' }, save, cancel));
    const write = button('Write cards', () => { edit(null); open(true); title.focus(); });
    /** The form, or the button that opens it. */
    const open = (on) => { form.hidden = !on; write.hidden = on; };
    box.append(list, note, write, form);

    const tell = (words, bad = false) => { note.replaceChildren(...[words].flat().flatMap((w) => [w, ' '])); note.className = bad ? 'note bad' : 'note good'; note.hidden = !words; };
    function edit(set) {
      editing = set?.id ?? '';
      opened = set && { title: set.title, cards: set.cards.map((c) => [c.front, c.back]) };
      heading.textContent = set ? `Change "${set.title}"` : 'Write new cards';
      title.value = set?.title ?? '';
      text.value = (set?.cards ?? []).map((c) => `${c.front} = ${c.back}`).join('\n');
      before = JSON.stringify([title.value, text.value]);
      if (set) { open(true); title.focus(); }
    }
    async function doing(work, done) {
      try { const got = await work(); ({ sets, today } = got); draw(); if (typeof done === 'function') done = done(); if (done) tell(got.left ? [done, got.left === 1 ? 'Left out: 1 line without "word = meaning", or there twice.' : `Left out: ${got.left} lines without "word = meaning", or there twice.`] : done); return true; } catch (e) { tell(e.message, true); return false; }
    }
    async function keep() {
      save.disabled = true;
      let changed = null;                                                  // saved somewhere else since: a second Save is meant
      const send = async () => {
        const got = await post('cards-save', { id: editing, title: title.value, text: text.value, was: opened ?? undefined });
        if (got.changed) changed = got.sets.find((s) => s.id === editing);
        return got;
      };
      if (await doing(send, () => (changed ? '' : 'Saved.'))) {
        if (!changed) { edit(null); open(false); write.focus(); } else {
          opened = { title: changed.title, cards: changed.cards.map((c) => [c.front, c.back]) };
          tell('These cards were changed somewhere else, so they were not saved. What you wrote is still here. Press Save cards again to put it in their place, or Cancel to keep the others.', true);
        }
      }
      save.disabled = false;
    }
    /** The question stands where the button was, with the keyboard on the way out: what is deleted or thrown away
     *  cannot be brought back. Without anything to lose (needed), the button does its work at once. */
    const deleting = (words, sure, work, goOn = 'Delete', needed = () => true) => {
      const place = el('span', { className: 'buttons' });
      const ask = button(words, () => {
        if (!needed()) return work();
        const keep = button('Keep it', () => { place.replaceChildren(ask); ask.focus(); });
        const yes = button(goOn, async (e) => { if (e?.detail > 1) return; place.replaceChildren(ask); await work(); });       // the second click of a double click is no yes
        place.replaceChildren(el('span', { textContent: sure }), yes, keep); keep.focus(); say(sure);
      });
      place.append(ask);
      return place;
    };
    /** The question that had the keyboard is gone with what was deleted. */
    const onward = () => (write.hidden ? title : write).focus();
    function draw() {
      const day = (d) => dateOf(`${d}T12:00`, { day: 'numeric', month: 'short' });
      const how = sets.length ? [el('p', { textContent: 'Say "practise my cards" to the glasses. Cards you miss come back sooner.' })] : [];
      list.replaceChildren(...how, ...sets.map((set) => {
        if (set.damaged) return el('details', { className: 'short' }, el('summary', {}, el('span', { textContent: set.title }), chevron()), el('div', { className: 'in' }, el('p', { className: 'small bad', textContent: set.note }), el('div', { className: 'buttons' }, deleting('Delete', 'Delete this set of cards?', async () => { if (await doing(() => post('cards-delete', { id: set.id }), 'The damaged file is deleted.')) onward(); }))));
        const n = set.cards.length, cards = el('ul', { className: 'plain' }, ...set.cards.map((c) => el('li', {}, el('span', { textContent: `${c.front} = ${c.back}`, translate: false }), ' ', el('span', { className: 'small soft', textContent: c.due <= today ? '(practise today)' : `(comes back ${day(c.due)})` }))));
        const remove = deleting('Delete', 'Delete this set of cards?', async () => { const gone = await doing(() => post('cards-delete', { id: set.id }), `"${set.title}" is deleted.`); if (editing === set.id) edit(null); if (gone) onward(); });
        const change = deleting('Change', 'Lose what you typed?', () => edit(set), 'Throw it away', unsaved);
        change.firstChild.setAttribute('aria-label', `Change: ${set.title}`);
        return el('details', { className: 'short' }, el('summary', {}, el('span', {}, el('span', { textContent: set.title, translate: false }), ' ', el('span', { className: 'small soft', textContent: `${n === 1 ? '1 card' : `${n} cards`}${set.due ? `, ${set.due} to practise today` : ''}` })), chevron()), el('div', { className: 'in' }, cards, el('div', { className: 'buttons' }, change, remove)));
      }));
      const n = sets.reduce((sum, s) => sum + s.cards.length, 0), due = sets.reduce((sum, s) => sum + (s.due || 0), 0);
      count(due ? `${due} to practise today` : n || '');
      if (!sets.length) list.append(el('p', { className: 'small soft', textContent: 'Say "teach me ten Spanish words" to the glasses and choose "Keep these cards" at the end.' }));
      if (sets.length > 1) list.append(el('div', {}, deleting('Delete all cards', 'Delete all cards?', async () => { let newer = false; const shown = sets.map((s) => s.id); if (await doing(async () => { const got = await post('cards-delete', { ids: shown }); newer = got.sets.length > 0; return { ...got, left: 0 }; }, () => (newer ? 'What you saw is deleted. Something was kept since then, and it is still here.' : 'All cards are deleted.'))) { if (editing) edit(null); onward(); } })));
    }
    edit(null);
    askBeforeLeaving(unsaved);
    // what is being written in the form stays while the list is loaded again
    shown(() => doing(() => get('cards')));
  },
};
