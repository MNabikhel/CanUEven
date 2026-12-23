// My things: the memory, the sentences the person said to CanUEven (features/memory.mjs). Switch it on, read it,
// delete one or all. Everything is put on the page as text, never as HTML.
import { make, help, press, dateOf } from './rows.js';

export default {
  id: 'memory',
  name: 'Memory', about: 'What you said to it',
  mount(box, { get, post, say, shown, count }) {
    let data = null, sure = false, busy = false;
    const tick = make('input', { type: 'checkbox', id: 'memory-on' });
    const note = make('p', { className: 'small soft', id: 'memory-note' });
    const away = make('p', { className: 'small soft', id: 'memory-away', textContent: 'Memory works only with the model on this computer: the model you use now gets nothing of what is remembered.' });
    const list = make('ul', { className: 'things', id: 'memory-list' });
    const all = make('div', { id: 'memory-all' });

    async function act(name, body) {
      if (busy) return;
      busy = true;
      try { await post(name, body); } catch (e) { say(e.message); }
      busy = false; sure = false;
      await load();
    }
    function draw() {
      tick.checked = Boolean(data?.on); tick.disabled = !data || data.damaged;
      note.textContent = !data ? '' : data.damaged ? 'The memory file cannot be read, so it is left as it is. "Delete everything" removes it.'
        : data.full ? 'The memory is full, so nothing new is kept. Delete some of it to make room.'
          : data.on ? 'On. What you say to the glasses is kept until you delete it.' : 'Off. Nothing new is kept.';
      away.hidden = !data || data.here !== false;
      list.replaceChildren(...(data?.lines ?? []).map((l) => make('li', {}, make('p', { textContent: l.said, translate: false }),
        make('p', { className: 'small soft', textContent: dateOf(l.at, { day: 'numeric', month: 'long', year: 'numeric' }), translate: false }),
        press('Delete', () => act('memory-delete', { id: l.id })))));
      all.replaceChildren(...(!data?.total && !data?.damaged ? [] : sure
        ? [make('p', { textContent: 'Delete the whole memory for good?' }), press('Delete everything', () => act('memory-delete', { all: true })), press('Keep it', () => { sure = false; draw(); })]
        : [press('Delete everything', () => { sure = true; draw(); })]));
      count(data?.total ? String(data.total) : data && !data.on ? 'Off' : '');
    }
    async function load() {
      try { data = await get('memory'); } catch (e) { say(e.message); }
      draw();
    }
    tick.addEventListener('change', () => act('memory-switch', { on: tick.checked }));
    box.append(make('label', { className: 'option' }, tick, make('span', { textContent: 'Remember what I say' })), note, away,
      help('Say "forget that" to see the last thing, and tap to delete it.'), list, all);
    shown(() => { sure = false; load(); });
  },
};
