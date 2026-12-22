// My things: the flash cards that are kept on this computer. See, change, add and delete them.
import { make as el, dateOf } from './rows.js';

export default {
  id: 'cards', name: 'Flash cards', about: 'Practise what you want to know',
  mount(box, { get, post, say, shown, count }) {
    const button = (text, onclick, className = 'plain small') => el('button', { type: 'button', textContent: text, onclick, className });
    const list = el('div'), note = el('p', { className: 'note', hidden: true });
    note.setAttribute('role', 'status');
    const title = el('input', { type: 'text', id: 'cards-title', maxLength: 60, placeholder: 'Spanish words' });
    const text = el('textarea', { id: 'cards-text', rows: 8, placeholder: 'gato = cat\nperro = dog' });
    list.style.cssText = 'margin-top: 14px;';
    let editing = '', sets = [], today = '';
    const heading = el('h3'), save = button('Save cards', keep, 'act'), cancel = button('Cancel', () => { edit(null); });
    const form = el('div', {}, heading, el('label', { className: 'field', htmlFor: 'cards-title', textContent: 'Name' }), title,
      el('label', { className: 'field', htmlFor: 'cards-text', textContent: 'Cards, one on each line, as: word = meaning' }), text, el('div', { className: 'buttons' }, save, cancel));
    box.append(el('p', { className: 'help', textContent: 'Say "practise my cards" to the glasses: each card comes back on the day it is due, sooner if you missed it.' }), list, note, form);

    const tell = (words, bad = false) => { note.replaceChildren(...[words].flat().flatMap((w) => [w, ' '])); note.className = bad ? 'note bad' : 'note good'; note.hidden = !words; say([words].flat()[0]); };
    function edit(set) {
      editing = set?.id ?? '';
      heading.textContent = set ? `Change "${set.title}"` : 'Write new cards';
      title.value = set?.title ?? '';
      text.value = (set?.cards ?? []).map((c) => `${c.front} = ${c.back}`).join('\n');
      cancel.hidden = !set;
      if (set) title.focus();
    }
    async function doing(work, done) {
      try { const got = await work(); ({ sets, today } = got); draw(); if (done) tell(got.left ? [done, got.left === 1 ? 'Left out: 1 line without "word = meaning", or there twice.' : `Left out: ${got.left} lines without "word = meaning", or there twice.`] : done); return true; } catch (e) { tell(e.message, true); return false; }
    }
    async function keep() {
      save.disabled = true;
      if (await doing(() => post('cards-save', { id: editing, title: title.value, text: text.value }), 'Saved.')) edit(null);
      save.disabled = false;
    }
    /** Asks once more in the same place: deleting cannot be undone. */
    const deleting = (words, sure, work) => {
      let asked = false;                                                   // not read from the button: its words can be Chinese
      const b = button(words, async () => {
        if (!asked) { asked = true; b.textContent = sure; say(sure); setTimeout(() => { asked = false; b.textContent = words; }, 5000); return; }
        await work();
      });
      return b;
    };
    function draw() {
      const day = (d) => dateOf(`${d}T12:00`, { day: 'numeric', month: 'short' });
      list.replaceChildren(...sets.map((set) => {
        if (set.damaged) return el('details', {}, el('summary', {}, set.title), el('p', { className: 'note bad', textContent: set.note }), el('div', { className: 'buttons' }, deleting('Delete', 'Really delete?', () => doing(() => post('cards-delete', { id: set.id }), 'The damaged file is deleted.'))));
        const n = set.cards.length, cards = el('ul', {}, ...set.cards.map((c) => el('li', {}, el('span', { textContent: `${c.front} = ${c.back}`, translate: false }), ' ', el('span', { className: 'detail', textContent: c.due <= today ? '(due today)' : `(comes back ${day(c.due)})` }))));
        const remove = deleting('Delete', 'Really delete?', async () => { await doing(() => post('cards-delete', { id: set.id }), `"${set.title}" is deleted.`); if (editing === set.id) edit(null); });
        const change = button('Change', () => edit(set));
        change.setAttribute('aria-label', `Change: ${set.title}`);
        return el('details', {}, el('summary', {}, el('span', { textContent: set.title, translate: false }), ' ', el('span', { className: 'detail', textContent: `${n === 1 ? '1 card' : `${n} cards`}, ${set.due ? `${set.due} due today` : 'none due today'}` })), cards, el('div', { className: 'buttons' }, change, remove));
      }));
      const n = sets.reduce((sum, s) => sum + s.cards.length, 0), due = sets.reduce((sum, s) => sum + (s.due || 0), 0);
      count(n && due ? `${n}, ${due} due today` : n || '');
      if (!sets.length) list.append(el('p', { className: 'help', textContent: 'Say "teach me ten Spanish words" to the glasses and choose "Keep these cards" at the end, or write some here.' }));
      if (sets.length > 1) list.append(el('div', { className: 'buttons' }, deleting('Delete all cards', 'Really delete all?', async () => { if (await doing(() => post('cards-delete', { all: true }), 'All cards are deleted.')) edit(null); })));
    }
    edit(null);
    // what is being written in the form stays while the list is loaded again
    shown(() => doing(() => get('cards')));
  },
};
