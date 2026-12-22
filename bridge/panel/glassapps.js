// My things: the apps for the glasses, what each has kept, what it may look at, and Delete.
// Everything is put on the page as text, never as HTML.
const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
const size = (n) => (n < 1024 ? `${n} bytes` : `${Math.ceil(n / 1024)} KB`);

export default {
  id: 'glassapps',
  title: 'Apps on your glasses',
  about: 'Say "open" and the name to the glasses, or "show my apps". Each app runs in a locked box on this computer: it reaches nothing but the display, its own notes, and what you allow it.',
  mount(box, { get, post, say, shown }) {
    let have = null, asking = '', busy = false;            // asking: "delete" or "forget" and the id, while it waits for a yes
    const list = make('ul', { className: 'apps', id: 'glassapps-list' }), none = make('p', { className: 'help', id: 'glassapps-none' });
    const note = make('p', { className: 'note', id: 'glassapps-note', hidden: true, tabIndex: -1 }), back = make('div', { className: 'buttons' });
    list.style.marginTop = '14px';
    box.append(note, list, none, back);
    const tell = (text, bad = false) => { note.hidden = !text; note.textContent = text; note.className = bad ? 'note bad' : 'note good'; if (text) say(text); };
    async function load() { try { have = await get('glassapps'); } catch (e) { have = null; tell(e.message, true); } draw(); }
    /** After a button: to the same app again, or to the message when it is gone. */
    const focusOn = (id) => { ([...list.children].find((li) => li.dataset.id === id)?.querySelector('button') ?? note).focus(); };
    async function act(route, body, done) {
      if (busy) return;
      busy = true;
      try { await post(route, body); asking = ''; tell(done); } catch (e) { tell(e.message, true); }
      busy = false;
      await load();
      focusOn(body.id);
    }
    const button = (textContent, className, press, label = '') => { const b = make('button', { type: 'button', className: `${className} small`, textContent }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', press); return b; };
    const ask = (what, id) => () => { asking = `${what} ${id}`; tell(''); draw(); list.querySelector('.act')?.focus(); };
    const no = () => { const id = asking.split(' ')[1]; asking = ''; draw(); focusOn(id); };

    function row(a) {
      const details = [a.about && a.about.replace(/([^.!?。！？])$/u, '$1.'), a.kept ? `It has kept ${size(a.kept)} here.` : '', a.allowed.length ? `May look at: ${a.allowed.map((x) => x.name || x.connector).join(', ')}.` : '', a.fault ? 'It stopped with a mistake the last time.' : '', a.included ? 'Came with CanUEven.' : ''].filter(Boolean);
      const detail = make('div', { className: 'detail', textContent: details.join(' ') }), buttons = make('div', { className: 'row-buttons' });
      if (asking === `delete ${a.id}`) {
        detail.textContent = a.included ? 'Put it away, and delete what it kept?' : "Delete it, with everything it kept? It can't be brought back.";
        buttons.append(button(a.included ? 'Put away' : 'Delete', 'plain', () => act('glassapp-delete', { id: a.id }, a.included ? `${a.name} is put away. It can be brought back below.` : `${a.name} is deleted.`), a.included ? `Put ${a.name} away` : `Delete ${a.name} for good`), button('Keep it', 'act', no));
      } else if (asking === `forget ${a.id}`) {
        detail.textContent = "Delete what it kept? The app stays, and starts afresh. This can't be undone.";
        buttons.append(button('Delete what it kept', 'plain', () => act('glassapp-forget', { id: a.id }, `What ${a.name} kept is deleted.`)), button('Leave it', 'act', no));
      } else {
        for (const x of a.allowed) buttons.append(button(`Take back: ${x.name || x.connector}`, 'plain', () => act('glassapp-deny', { id: a.id, connector: x.connector }, `${a.name} has to ask again before it looks at ${x.name || x.connector}.`), `${a.name} may no longer look at ${x.name || x.connector}`));
        if (a.kept) buttons.append(button('Delete what it kept', 'plain', ask('forget', a.id), `Delete what ${a.name} kept`));
        buttons.append(button(a.included ? 'Put away' : 'Delete', 'plain', ask('delete', a.id), `${a.included ? 'Put away' : 'Delete'} ${a.name}`));
      }
      // several buttons do not fit beside the text: under it
      if (buttons.children.length > 1) Object.assign(buttons.style, { gridColumn: '1 / -1', gridRow: 'auto', flexWrap: 'wrap', marginTop: '8px' });
      const li = make('li', {}, make('span', { className: 'title', textContent: a.name }), detail, buttons);
      li.dataset.id = a.id;
      return li;
    }
    function draw() {
      const apps = have?.apps ?? [];
      list.replaceChildren(...apps.map(row));
      none.hidden = !have || apps.length > 0;
      none.textContent = 'You have no apps for the glasses yet.';
      back.replaceChildren(...(have?.putAway ? [button(`Bring back the apps that came with CanUEven (${have.putAway})`, 'plain', () => act('glassapps-back', {}, 'They are back.'))] : []));
    }
    shown(() => { asking = ''; tell(''); load(); });
  },
};
