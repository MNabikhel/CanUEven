// "Names" on the screen My things: names and words the glasses should hear correctly.
import { make } from './rows.js';

export default {
  id: 'words', name: 'Names', about: 'Names it should hear right',
  mount(box, page) {
    const word = make('input', { type: 'text', id: 'words-word', maxLength: 60, autocomplete: 'off', spellcheck: false, placeholder: 'Name' });
    const heard = make('input', { type: 'text', id: 'words-heard', maxLength: 120, autocomplete: 'off', spellcheck: false, placeholder: ' ' });
    const add = make('button', { type: 'submit', id: 'words-add', className: 'btn', textContent: 'Add' });
    const note = make('p', { className: 'note', id: 'words-note', hidden: true });
    const list = make('ul', { id: 'words-list', className: 'things' });
    const all = make('button', { type: 'button', id: 'words-remove-all', className: 'btn', textContent: 'Remove all', hidden: true });
    const sure = make('div', { className: 'ask-first', hidden: true });
    const form = make('form', { id: 'words-form' },
      make('label', { className: 'small soft over', htmlFor: 'words-word', textContent: 'A name or word, spelled your way' }), make('div', { className: 'field' }, word, add),
      make('label', { className: 'small soft over', htmlFor: 'words-heard', textContent: 'What the glasses showed instead (optional)' }), make('div', { className: 'field plain' }, heard),
      make('p', { className: 'small soft', textContent: 'For example: Siobhan, shown as "shivawn". Put a comma between two or more.' }));
    box.append(form, note, list, make('div', {}, all), sure);

    const tell = (text, bad) => { note.textContent = text; note.className = bad ? 'note bad' : 'note good'; note.hidden = !text; if (text) page.say(text); };
    let listed = [];                      // what this window shows: "Delete all" takes these and no others
    function draw({ words }) {
      listed = words.map((w) => w.word);
      list.replaceChildren(...words.map((w) => {
        const text = make('span', {}, make('strong', { textContent: w.word, translate: false }));
        if (w.says.length) text.append(make('span', { className: 'small soft line' }, 'Also when it hears: ', make('span', { textContent: w.says.join(', '), translate: false })));
        const gone = make('button', { type: 'button', className: 'btn', textContent: 'Remove' });
        gone.setAttribute('aria-label', `Remove: ${w.word}`);
        gone.onclick = () => change({ remove: w.word }, `${w.word} was removed.`).then(() => word.focus());
        return make('li', { className: 'one' }, text, gone);
      }));
      page.count(words.length || '');
      all.hidden = words.length < 2;
      sure.hidden = true;
    }
    async function change(what, done) {
      try { const got = await page.post('words', what); draw(got); tell(typeof done === 'function' ? done(got) : done); return true; } catch (e) { tell(e.message, true); return false; }
    }
    // asked in place of the link that asked, with the keyboard on the way out
    all.onclick = () => {
      const keep = make('button', { type: 'button', className: 'btn', textContent: 'Keep them' });
      const yes = make('button', { type: 'button', className: 'btn', textContent: 'Delete all' });
      const back = () => { sure.hidden = true; all.hidden = false; all.focus(); };
      keep.onclick = back;
      sure.onkeydown = (e) => { if (e.key === 'Escape') back(); };
      sure.setAttribute('role', 'group'); sure.setAttribute('aria-labelledby', 'words-asked');
      yes.onclick = (e) => { if (e?.detail > 1) return; change({ removeAll: true, words: listed }, (got) => (got.words.length ? 'What you saw is deleted. Something was kept since then, and it is still here.' : 'All words were removed.')).then(() => word.focus()); };
      sure.replaceChildren(make('p', { id: 'words-asked', textContent: 'Remove all of them?' }), make('div', { className: 'buttons' }, yes, keep));
      all.hidden = true; sure.hidden = false; keep.focus();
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
