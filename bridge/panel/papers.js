// Papers, on the screen My things: add files or paste text, try a question, read what was
// taken out of a file, delete.
import { make as el, dateOf } from './rows.js';
const KIND = { pdf: 'PDF', word: 'Word', markdown: 'Markdown', text: 'Text', pasted: 'Pasted text', damaged: 'Damaged: cannot be searched' };
const TYPES = '.pdf,.docx,.txt,.md,.markdown,.text,.doc';

export default {
  id: 'papers',
  name: 'Papers', about: 'Ask about a lease or a manual',
  mount(box, { get, post, say, shown, count }) {
    let list = [], naming = '', typed = '', asking = '', most = 30 * 1024 * 1024, openId = '', busy = false;
    const status = el('p', { className: 'note', role: 'status' }), // several sentences are several pieces, so that each finds its Chinese words
      line = (text, kind) => el('div', { className: `note ${kind}` }, ...[text].flat().flatMap((t) => [t, ' ']));
    status.className = '';
    const note = (text, kind = '') => { status.replaceChildren(line(text, kind)); };

    // ---- adding files ----
    const input = el('input', { type: 'file', multiple: true, accept: TYPES, className: 'sr-only', tabIndex: -1 });
    input.setAttribute('aria-hidden', 'true');
    const pick = el('button', { type: 'button', className: 'act', textContent: 'Add files' }), paste = el('button', { type: 'button', className: 'plain', textContent: 'Paste text' });
    paste.setAttribute('aria-expanded', 'false');
    const drop = el('div', {}, el('div', { className: 'buttons' }, pick, paste), el('p', { className: 'help', textContent: 'PDF, Word (.docx), Markdown or plain text. You can also drop files here.' }), input);
    drop.style.cssText = 'border:2px dashed var(--line);border-radius:10px;padding:0 16px 14px;margin-top:14px';
    const setBusy = (on) => { busy = on; pick.disabled = keep.disabled = on; };

    async function add(files) {
      if (busy || !files.length) return;
      setBusy(true);
      const good = [], bad = [];
      for (const [i, file] of [...files].entries()) {
        note([`Reading ${file.name}...`, ...(files.length > 1 ? [`(${i + 1} of ${files.length})`] : [])], 'busy');
        try {
          if (file.size > most) throw new Error(`It is bigger than ${Math.round(most / 1024 / 1024)} MB. Add the part you need as a file of its own.`);
          good.push(told(await add1(file), file.name));
        } catch (e) { bad.push([el('span', { textContent: `${file.name}:`, translate: false }), e.message]); }
        await load();
      }
      setBusy(false); input.value = '';
      const plainly = good.filter((g) => g.length === 1 && g.added);                       // many at once: one line for those with nothing more to say
      status.replaceChildren(...bad.map((b) => line(b, 'bad')), ...(plainly.length > 3 ? [`${plainly.length} papers are added.`, ...good.filter((g) => !plainly.includes(g))] : good).map((g) => line(g, 'good')));
    }
    /** The file as it is: too big for a JSON text. The address holds the bridge key, as every address of this page. */
    async function add1(file) {
      let bytes, r;
      try { bytes = await file.arrayBuffer(); } catch { throw new Error('It could not be opened. If it is a folder, add the files in it.'); }
      if (!bytes.byteLength) throw new Error('That file is empty. Check that you picked the right one.');
      try { r = await fetch(`pc/papers-add?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes }); }
      catch { throw new Error('CanUEven has stopped. Start it again with the start file.'); }
      const got = await r.json().catch(() => ({}));
      if (!r.ok || got.error) throw new Error(got.error || `Something went wrong (code ${r.status}).`);
      return got;
    }
    const told = ({ paper, already, renamed }, from) => (already ? [from && from !== paper.name ? `${from}: the same text is here already, as “${paper.name}”.` : `“${paper.name}” is here already.`]
      : Object.assign([`“${paper.name}” is added.`, ...(renamed ? ['Another paper had that name, so it got a number. If this one replaces it, delete the old one.'] : []), ...sentences(paper.note)], { added: true }));
    const sentences = (text) => (text ? text.split(/(?<=\.) (?=[A-Z])/) : []);
    pick.onclick = () => input.click();
    input.onchange = () => add([...input.files]);
    // a file that is dropped beside the box must not replace the page
    const holdsFiles = (e) => [...e.dataTransfer?.types ?? []].includes('Files');
    addEventListener('dragover', (e) => { if (!holdsFiles(e)) return; e.preventDefault(); const here = drop.contains(e.target); e.dataTransfer.dropEffect = here ? 'copy' : 'none'; drop.style.borderColor = here ? 'var(--go)' : 'var(--line)'; });
    addEventListener('dragleave', () => { drop.style.borderColor = 'var(--line)'; });
    addEventListener('drop', (e) => { if (!holdsFiles(e)) return; e.preventDefault(); drop.style.borderColor = 'var(--line)'; if (drop.contains(e.target)) add([...e.dataTransfer.files]); });

    // ---- pasting ----
    const name = el('input', { type: 'text', id: 'papers-name', maxLength: 90, placeholder: 'Wi-Fi and alarm', autocomplete: 'off' }), words = el('textarea', { id: 'papers-words', rows: 7 });
    const keep = el('button', { type: 'button', className: 'act', textContent: 'Add this text' });
    const form = el('div', { hidden: true }, el('label', { className: 'field', htmlFor: 'papers-name', textContent: 'Name' }), name, el('label', { className: 'field', htmlFor: 'papers-words', textContent: 'Text' }), words, el('div', { className: 'buttons' }, keep));
    paste.onclick = () => { form.hidden = !form.hidden; paste.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) name.focus(); };
    keep.onclick = async () => {
      if (!words.value.trim()) { note('Paste or type the text first.', 'bad'); words.focus(); return; }
      if (words.value.length > 2_000_000) { note('That is longer than about 800 pages. Add the part you need.', 'bad'); return; }
      setBusy(true);
      try { note(told(await post('papers-paste', { name: name.value, text: words.value })), 'good'); name.value = words.value = ''; form.hidden = true; paste.setAttribute('aria-expanded', 'false'); paste.focus(); await load(); }
      catch (e) { note(e.message, 'bad'); }
      setBusy(false);
    };

    // ---- trying a question ----
    const q = el('input', { type: 'text', placeholder: 'How long is the notice period?', autocomplete: 'off', maxLength: 600 }), ask = el('button', { type: 'button', className: 'plain', textContent: 'Find it' }), answer = el('div', {});
    q.setAttribute('aria-label', 'A question about your papers');
    answer.setAttribute('aria-live', 'polite');
    const tryRow = el('div', { className: 'ask wide' }, q, ask);
    let turn = 0;
    async function find() {
      const question = q.value.trim();
      if (!question) { q.focus(); return; }
      const mine = ++turn;
      ask.disabled = true; answer.replaceChildren(el('p', { className: 'note', textContent: 'Looking...' }));
      const slow = setTimeout(() => { if (mine === turn) answer.replaceChildren(el('p', { className: 'note', textContent: 'Not found with these words. The AI is trying others, which can take 15 seconds...' })); }, 1500);
      try {
        const r = await post('papers-ask', { question }); clearTimeout(slow);
        if (mine !== turn) return;
        if (!r.places.length) answer.replaceChildren(el('p', { className: 'note', textContent: 'Nothing about that in your papers. Try other words for it.' }));
        else answer.replaceChildren(...(r.loose ? [el('p', { className: 'note', textContent: 'The closest I found:' })] : []), ...r.places.map(place), ...(plain ? [] : [el('p', { className: 'help', textContent: whyNoLine })]));
        if (r.places.length && plain) {
          const line = el('p', { className: 'note', textContent: 'The AI is writing a line in plain words...' });
          answer.firstElementChild.after(line);
          const said = r.places[0].line ? { plain: r.places[0].line, mark: r.places[0].mark } : await post('papers-plain', { question: r.question, id: r.places[0].id, at: r.places[0].at }).catch(() => ({}));
          if (mine !== turn) return;
          if (said.plain) line.replaceChildren('In plain words, by the AI:', ' ', el('span', { textContent: `${said.plain}${said.mark ? ` ${said.mark}` : ''}`, translate: false }));
          else if (said.unsure) line.textContent = 'The AI thinks this may not answer the question.';
          else line.remove();
        }
      } catch (e) { if (mine === turn) answer.replaceChildren(el('p', { className: 'note bad', textContent: e.message })); }
      finally { clearTimeout(slow); if (mine === turn) ask.disabled = false; }
    }
    const place = (p) => {
      const at = p.text.indexOf(p.key), text = el('p', { translate: false }), quote = el('blockquote', {}, text, el('p', { className: 'help' }, el('span', { textContent: p.name, translate: false }), ...(p.page ? [' · ', `page ${p.page}`] : [])));
      quote.style.cssText = 'margin:12px 0 0;padding:2px 0 2px 14px;border-left:3px solid var(--go)';
      text.style.cssText = 'margin:0;white-space:pre-wrap;overflow-wrap:anywhere';
      if (at < 0) text.append(el('b', { textContent: p.key }));
      else text.append(p.text.slice(0, at), el('b', { textContent: p.text.slice(at, at + p.key.length) }), p.text.slice(at + p.key.length));
      return quote;
    };
    ask.onclick = find;
    q.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) find(); };
    let plain = false;
    const whyNoLine = 'The sentence in plain words is left out: only a model on this computer gets to read from your papers, and the model chosen in Settings runs elsewhere.';
    const tryBox = el('div', { hidden: true }, el('h3', { textContent: 'Try a question here' }), tryRow, answer);

    // ---- what is here ----
    const items = el('ul', {}), all = el('div', { className: 'buttons' }), here = el('div', { hidden: true }, el('h3', { textContent: 'Your papers' }), items, all);
    items.style.cssText = 'list-style:none;margin:0;padding:0';
    const button = (text, does, label = '') => { const b = el('button', { type: 'button', className: 'plain small', textContent: text, onclick: does }); if (label) b.setAttribute('aria-label', label); return b; };
    const size = (p) => { const n = p.pages || Math.max(1, Math.round(p.chars / 2500)); return !p.pages && p.chars < 1500 ? 'short' : p.pages ? (n === 1 ? '1 page' : `${n} pages`) : n === 1 ? 'about 1 page' : `about ${n} pages`; };
    function draw(focus = '') {
      const at = document.activeElement, had = at?.dataset?.renaming ? [at.selectionStart, at.selectionEnd] : null;
      here.hidden = tryBox.hidden = !list.length;
      items.replaceChildren(...list.map((p) => {
        const row = el('li', {}), about = `${KIND[p.kind] ?? 'Text'}, ${size(p)}, added ${dateOf(p.added)}`;
        row.style.cssText = 'padding:12px 0;border-top:1px solid var(--line)';
        const title = el('b', { textContent: p.name, translate: false }); title.style.overflowWrap = 'anywhere';
        const does = el('div', { className: 'buttons' }); does.style.marginTop = '8px';
        if (naming === p.id) {
          const field = el('input', { type: 'text', value: typed, maxLength: 90, autocomplete: 'off' }), back = () => { naming = ''; draw(`renamed ${p.id}`); };
          field.setAttribute('aria-label', `New name: ${p.name}`); field.dataset.renaming = '1';
          const save = async () => { try { const { name } = await post('papers-rename', { id: p.id, name: field.value }); note(`It is called “${name}” now.`, 'good'); naming = ''; await load(); draw(`renamed ${p.id}`); } catch (e) { note(e.message, 'bad'); } };
          field.oninput = () => { typed = field.value; };
          field.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) save(); else if (e.key === 'Escape') back(); };
          does.append(field, button('Save the name', save), button('Cancel', back));
          if (focus === `name ${p.id}`) setTimeout(() => { field.focus(); field.select(); });
          // drawn again while the name was being typed (a file was finished): the keyboard goes back where it was
          else if (had) setTimeout(() => { field.focus(); field.setSelectionRange(had[0], had[1]); });
        } else if (asking === p.id) {
          const yes = button('Delete it', () => drop1(p)), no = button('Keep it', () => { asking = ''; draw(p.id); });
          does.append(el('span', { textContent: 'Delete this paper from CanUEven? Your own file stays where it is.' }), yes, no);
          if (focus === p.id) setTimeout(() => no.focus());
        } else {
          const read = button(openId === p.id ? 'Hide the text' : 'Show the text', () => toggle(p), openId === p.id ? `Hide the text: ${p.name}` : `Show the text: ${p.name}`), del = button('Delete', () => { asking = p.id; draw(p.id); }, `Delete: ${p.name}`);
          read.setAttribute('aria-expanded', String(openId === p.id));
          const ren = button('Rename', () => { naming = p.id; typed = p.name; draw(`name ${p.id}`); }, `Rename: ${p.name}`);
          does.append(read, ren, del);
          if (focus === `renamed ${p.id}`) setTimeout(() => ren.focus());
          if (focus === p.id) setTimeout(() => del.focus());
          if (focus === `text ${p.id}`) setTimeout(() => read.focus());
        }
        row.append(title, el('p', { className: 'help', textContent: about }), ...(p.note ? [line(sentences(p.note), 'bad')] : []), does);
        if (openId === p.id && shownText !== null) {
          const text = el('pre', { textContent: shownText, tabIndex: 0, translate: false }); text.setAttribute('aria-label', `The text: ${p.name}`);
          text.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:14px;max-height:320px;overflow:auto;background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin:10px 0 0';
          row.append(text);
        }
        return row;
      }));
      all.replaceChildren();
      if (list.length > 1) {
        if (asking === 'all') {
          const no = button('Keep them', () => { asking = ''; draw('all'); });
          all.append(el('span', { textContent: `Delete all ${list.length} papers from CanUEven? Your own files stay where they are.` }), button('Delete all', clear), no);
          if (focus === 'all') setTimeout(() => no.focus());
        } else { const b = button('Delete all papers', () => { asking = 'all'; draw('all'); }); all.append(b); if (focus === 'all') setTimeout(() => b.focus()); }
      }
    }
    let shownText = null;
    async function toggle(p) {
      if (openId === p.id) { openId = ''; shownText = null; return draw(`text ${p.id}`); }
      try { shownText = (await get(`papers-text?id=${p.id}`)).text.replace(/\f/g, '\n\n----------\n\n'); openId = p.id; } catch (e) { note(e.message, 'bad'); }
      draw(`text ${p.id}`);
    }
    async function gone(what, does) {
      asking = '';
      try { await does(); note(what, 'good'); say(what); openId = ''; shownText = null; turn++; answer.replaceChildren(); ask.disabled = false; } catch (e) { note(e.message, 'bad'); }
      await load();
      pick.focus();
    }
    const drop1 = (p) => gone(`“${p.name}” is deleted.`, () => post('papers-delete', { id: p.id }));
    const clear = () => gone('All papers are deleted.', () => post('papers-clear'));
    async function load() {
      try { const r = await get('papers'); list = r.papers; count(list.length || ''); plain = r.plain; most = r.most; draw(); } catch (e) { note(e.message, 'bad'); }
    }

    box.append(el('p', { className: 'help', textContent: 'Add your lease, a contract or a manual. Then ask the glasses: “In my papers, how long is the notice period?”' }), drop, form, status, tryBox, here,
      el('p', { className: 'help', textContent: 'The glasses show the sentence that fits best, word for word, with the name of the paper. Only the text is kept, in CanUEven’s folder on this computer, until you delete it here. Your papers are never sent to a cloud service. What the glasses show travels to your phone like any other answer.' }));
    box.lastChild.style.marginTop = '18px';
    shown(load);
  },
};
