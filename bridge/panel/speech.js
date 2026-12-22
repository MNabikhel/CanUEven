// "Names" on the screen My things: names and words the glasses should hear correctly.
import { make } from './rows.js';

export default {
  id: 'words', name: 'Names', about: 'Names it should hear right',
  mount(box, page) {
    const word = make('input', { type: 'text', id: 'words-word', maxLength: 60, autocomplete: 'off', spellcheck: false });
    const heard = make('input', { type: 'text', id: 'words-heard', maxLength: 120, autocomplete: 'off', spellcheck: false });
    const add = make('button', { type: 'submit', id: 'words-add', className: 'act', textContent: 'Add' });
    const note = make('p', { className: 'note', id: 'words-note', hidden: true });
    const list = make('ul', { id: 'words-list' });
    list.style.cssText = 'list-style:none;padding:0;margin:12px 0 0';
    const all = make('button', { type: 'button', id: 'words-remove-all', className: 'plain', textContent: 'Remove all', hidden: true });
    const form = make('form', { id: 'words-form' },
      make('label', { className: 'field', htmlFor: 'words-word', textContent: 'A name or a word, written the way you want to see it' }), word,
      make('label', { className: 'field', htmlFor: 'words-heard', textContent: 'What the glasses showed instead (you can leave this empty)' }), heard,
      make('p', { className: 'help', textContent: 'They are used from your next question on. Fill this in for a word that still comes out wrong, for example Siobhan, shown as "shivawn". Put a comma between two or more.' }),
      make('div', { className: 'buttons' }, add));
    all.style.marginTop = '12px';
    box.append(form, note, list, all);

    const tell = (text, bad) => { note.textContent = text; note.className = bad ? 'note bad' : 'note good'; note.hidden = !text; if (text) page.say(text); };
    function draw({ words }) {
      list.replaceChildren(...words.map((w) => {
        const text = make('span', {}, make('strong', { textContent: w.word, translate: false }));
        if (w.says.length) text.append(make('span', { className: 'help', style: 'display:block' }, 'Also when it hears: ', make('span', { textContent: w.says.join(', '), translate: false })));
        text.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere';
        const gone = make('button', { type: 'button', className: 'plain small', textContent: 'Remove' });
        gone.setAttribute('aria-label', `Remove: ${w.word}`);
        gone.onclick = () => change({ remove: w.word }, `${w.word} was removed.`).then(() => word.focus());
        const li = make('li', {}, text, gone);
        li.style.cssText = 'display:flex;gap:12px;align-items:center;padding:6px 0';
        return li;
      }));
      page.count(words.length || '');
      all.hidden = words.length < 2;
      all.textContent = 'Remove all'; sure = false;
    }
    async function change(what, done) {
      try { draw(await page.post('words', what)); tell(done); return true; } catch (e) { tell(e.message, true); return false; }
    }
    let sure = false;
    all.onclick = (e) => {
      if (e?.detail > 1) return;                                              // the second click of a double click is no yes
      if (!sure) { sure = true; all.textContent = 'Press again to remove all of them'; return; }
      change({ removeAll: true }, 'All words were removed.');
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = word.value.trim();
      add.disabled = true;
      if (await change({ add: name, heard: heard.value }, `${name} is on the list. Try it: ask something with it on the glasses.`)) { word.value = ''; heard.value = ''; }
      add.disabled = false;
      word.focus();
    };
    page.shown(() => page.get('words').then(draw, (e) => tell(e.message, true)));
  },
};
