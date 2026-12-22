// My things: the flash cards that are kept on this computer. See, change, add and delete them.
export default {
  id: 'cards', title: 'My flash cards',
  about: 'Say "practise my cards" to the glasses: each card comes back on the day it is due, sooner if you missed it.', open: 'Write cards',
  mount(box, { get, post, say, shown, count = () => {} }) {
    const el = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
    const button = (text, onclick, className = 'plain small') => el('button', { type: 'button', textContent: text, onclick, className });
    const list = el('div'), note = el('p', { className: 'note', hidden: true });
    note.setAttribute('role', 'status');
    const title = el('input', { type: 'text', id: 'cards-title', maxLength: 60, placeholder: 'Spanish words' });
    const text = el('textarea', { id: 'cards-text', rows: 8, placeholder: 'gato = cat\nperro = dog' });
    text.style.cssText = 'display: block; width: 100%; box-sizing: border-box; font: inherit; padding: 8px 10px; margin-top: 4px; border: 1px solid #738079; border-radius: 8px;';
    list.style.cssText = 'margin-top: 14px;';
    let editing = '', sets = [], today = '';
    const heading = el('h3'), save = button('Save cards', keep, 'act'), cancel = button('Cancel', () => { edit(null); });
    const form = el('div', {}, heading, el('label', { className: 'field', htmlFor: 'cards-title', textContent: 'Name' }), title,
      el('label', { className: 'field', htmlFor: 'cards-text', textContent: 'Cards, one on each line, as: word = meaning' }), text, el('div', { className: 'buttons' }, save, cancel));
    box.append(list, note, form);

    const tell = (words, bad = false) => { note.textContent = words; note.className = bad ? 'note bad' : 'note good'; note.hidden = !words; say(words); };
    function edit(set) {
      editing = set?.id ?? '';
      heading.textContent = set ? `Change "${set.title}"` : 'Write new cards';
      title.value = set?.title ?? '';
      text.value = (set?.cards ?? []).map((c) => `${c.front} = ${c.back}`).join('\n');
      cancel.hidden = !set;
      if (set) title.focus();
    }
    async function doing(work, done) {
      try { const got = await work(); ({ sets, today } = got); draw(); if (done) tell(got.left ? `${done} Left out: ${got.left} ${got.left === 1 ? 'line' : 'lines'} without "word = meaning", or there twice.` : done); return true; } catch (e) { tell(e.message, true); return false; }
    }
    async function keep() {
      save.disabled = true;
      if (await doing(() => post('cards-save', { id: editing, title: title.value, text: text.value }), 'Saved.')) edit(null);
      save.disabled = false;
    }
    /** Asks once more in the same place: deleting cannot be undone. */
    const deleting = (words, sure, work) => {
      const b = button(words, async () => {
        if (b.textContent !== sure) { b.textContent = sure; say(sure); setTimeout(() => { b.textContent = words; }, 5000); return; }
        await work();
      });
      return b;
    };
    function draw() {
      const day = (d) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      list.replaceChildren(...sets.map((set) => {
        const n = set.cards.length, cards = el('ul', {}, ...set.cards.map((c) => el('li', { textContent: `${c.front} = ${c.back}   (${c.due <= today ? 'due today' : `comes back ${day(c.due)}`})` })));
        const remove = deleting('Delete', 'Really delete?', async () => { await doing(() => post('cards-delete', { id: set.id }), `"${set.title}" is deleted.`); if (editing === set.id) edit(null); });
        const change = button('Change', () => edit(set));
        change.setAttribute('aria-label', `Change ${set.title}`);
        return el('details', {}, el('summary', { textContent: `${set.title}: ${n} ${n === 1 ? 'card' : 'cards'}, ${set.due ? `${set.due} due today` : 'none due today'}` }), cards, el('div', { className: 'buttons' }, change, remove));
      }));
      const n = sets.reduce((sum, s) => sum + s.cards.length, 0), due = sets.reduce((sum, s) => sum + (s.due || 0), 0);
      count(n ? `${n} ${n === 1 ? 'card' : 'cards'}, ${due || 'none'} due today` : 'None yet');
      if (!sets.length) list.append(el('p', { className: 'help', textContent: 'No cards are kept yet. Say "teach me ten Spanish words" to the glasses and choose "Keep these cards" at the end, or write some here.' }));
      if (sets.length > 1) list.append(el('div', { className: 'buttons' }, deleting('Delete all cards', 'Really delete all?', async () => { if (await doing(() => post('cards-delete', { all: true }), 'All cards are deleted.')) edit(null); })));
    }
    edit(null);
    // what is being written in the form stays while the list is loaded again
    shown(() => doing(() => get('cards')));
  },
};
