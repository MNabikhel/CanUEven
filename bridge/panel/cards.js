// My things: the flash cards that are kept on this computer. See, change, add and delete them.
import { make as el, dateOf, press, chevron } from './rows.js';

export default {
  id: 'cards', name: 'Flash cards', about: 'Practise what you want to know',
  mount(box, { get, post, say, shown, count }) {
    const button = (text, onclick) => press(text, onclick);
    const list = el('div'), note = el('p', { className: 'note', hidden: true });
    note.setAttribute('role', 'status');
    const title = el('input', { type: 'text', id: 'cards-title', maxLength: 60, placeholder: 'Spanish words' });
    const text = el('textarea', { id: 'cards-text', rows: 8, placeholder: 'gato = cat\nperro = dog' });
    let editing = '', sets = [], today = '';
    const heading = el('h3'), save = button('Save cards', keep), cancel = button('Cancel', () => { edit(null); open(false); });
    const form = el('div', { hidden: true }, heading, el('label', { className: 'small soft over', htmlFor: 'cards-title', textContent: 'Name' }), el('div', { className: 'field plain' }, title),
      el('label', { className: 'small soft over', htmlFor: 'cards-text', textContent: 'Cards, one on each line, as: word = meaning' }), el('div', { className: 'field plain tall' }, text), el('div', { className: 'buttons' }, save, cancel));
    const write = button('Write cards', () => { edit(null); open(true); title.focus(); });
    /** The form, or the button that opens it. */
    const open = (on) => { form.hidden = !on; write.hidden = on; };
    const how = el('p', { hidden: true, textContent: 'Say "practise my cards" to the glasses. Cards you miss come back sooner.' });      // once there are cards
    box.append(how, list, note, write, form);

    const tell = (words, bad = false) => { note.replaceChildren(...[words].flat().flatMap((w) => [w, ' '])); note.className = bad ? 'note bad' : 'note good'; note.hidden = !words; say([words].flat()[0]); };
    function edit(set) {
      editing = set?.id ?? '';
      heading.textContent = set ? `Change "${set.title}"` : 'Write new cards';
      title.value = set?.title ?? '';
      text.value = (set?.cards ?? []).map((c) => `${c.front} = ${c.back}`).join('\n');
      if (set) { open(true); title.focus(); }
    }
    async function doing(work, done) {
      try { const got = await work(); ({ sets, today } = got); draw(); if (done) tell(got.left ? [done, got.left === 1 ? 'Left out: 1 line without "word = meaning", or there twice.' : `Left out: ${got.left} lines without "word = meaning", or there twice.`] : done); return true; } catch (e) { tell(e.message, true); return false; }
    }
    async function keep() {
      save.disabled = true;
      if (await doing(() => post('cards-save', { id: editing, title: title.value, text: text.value }), 'Saved.')) { edit(null); open(false); write.focus(); }
      save.disabled = false;
    }
    /** The question stands where the button was, with the keyboard on the way out: deleting cannot be undone. */
    const deleting = (words, sure, work) => {
      const place = el('span', { className: 'buttons' });
      const ask = button(words, () => {
        const keep = button('Keep it', () => { place.replaceChildren(ask); ask.focus(); });
        const yes = button('Delete', async (e) => { if (e?.detail > 1) return; await work(); });       // the second click of a double click is no yes
        place.replaceChildren(el('span', { textContent: sure }), yes, keep); keep.focus(); say(sure);
      });
      place.append(ask);
      return place;
    };
    function draw() {
      const day = (d) => dateOf(`${d}T12:00`, { day: 'numeric', month: 'short' });
      list.replaceChildren(...sets.map((set) => {
        if (set.damaged) return el('details', { className: 'short' }, el('summary', {}, el('span', { textContent: set.title }), chevron()), el('div', { className: 'in' }, el('p', { className: 'small bad', textContent: set.note }), el('div', { className: 'buttons' }, deleting('Delete', 'Delete this set of cards?', () => doing(() => post('cards-delete', { id: set.id }), 'The damaged file is deleted.')))));
        const n = set.cards.length, cards = el('ul', { className: 'plain' }, ...set.cards.map((c) => el('li', {}, el('span', { textContent: `${c.front} = ${c.back}`, translate: false }), ' ', el('span', { className: 'small soft', textContent: c.due <= today ? '(practise today)' : `(comes back ${day(c.due)})` }))));
        const remove = deleting('Delete', 'Delete this set of cards?', async () => { await doing(() => post('cards-delete', { id: set.id }), `"${set.title}" is deleted.`); if (editing === set.id) edit(null); });
        const change = button('Change', () => edit(set));
        change.setAttribute('aria-label', `Change: ${set.title}`);
        return el('details', { className: 'short' }, el('summary', {}, el('span', {}, el('span', { textContent: set.title, translate: false }), ' ', el('span', { className: 'small soft', textContent: `${n === 1 ? '1 card' : `${n} cards`}${set.due ? `, ${set.due} to practise today` : ''}` })), chevron()), el('div', { className: 'in' }, cards, el('div', { className: 'buttons' }, change, remove)));
      }));
      const n = sets.reduce((sum, s) => sum + s.cards.length, 0), due = sets.reduce((sum, s) => sum + (s.due || 0), 0);
      count(due ? `${due} to practise today` : n || '');
      how.hidden = !sets.length;
      if (!sets.length) list.append(el('p', { className: 'small soft', textContent: 'Say "teach me ten Spanish words" to the glasses and choose "Keep these cards" at the end.' }));
      if (sets.length > 1) list.append(el('div', {}, deleting('Delete all cards', 'Delete all cards?', async () => { if (await doing(() => post('cards-delete', { all: true }), 'All cards are deleted.')) edit(null); })));
    }
    edit(null);
    // what is being written in the form stays while the list is loaded again
    shown(() => doing(() => get('cards')));
  },
};
