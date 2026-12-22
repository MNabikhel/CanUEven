// My things: the memory, what the person said to CanUEven (features/memory.mjs, memory/store.mjs). Switch it on,
// choose for how long, search it, see one day, delete it. Everything is put on the page as text, never as HTML.
import { dayOf } from '../glasses/kept.js';
import { pageLanguage } from '../glasses/language.js';
import { make, help, dateOf } from './rows.js';

export default {
  id: 'memory',
  name: 'Memory', about: 'What you said to it',
  mount(box, { get, post, say, shown, count, call }) {
    let data = null, find = '', day = '', busy = false, asked = 0;
    let asking = '';                                                  // the line's id, 'day' or 'all': whose Delete waits for a yes

    const tick = make('input', { type: 'checkbox', id: 'memory-on' });
    const onHelp = make('p', { className: 'help', id: 'memory-on-help' });
    const keep = make('select', { id: 'memory-keep' }, ...[['month', '30 days'], ['year', '1 year'], ['always', 'Until I delete it']].map(([value, textContent]) => make('option', { value, textContent })));
    const keeper = make('div', {}, make('label', { className: 'field', htmlFor: 'memory-keep', textContent: 'How long it is kept' }), keep, help('Choosing a shorter time deletes what is older at once.'));
    const cloud = make('input', { type: 'checkbox', id: 'memory-cloud' });
    const cloudText = make('span');
    const cloudRow = make('div', { id: 'memory-cloud-row' }, make('label', { className: 'tick', style: 'margin-top:12px' }, cloud, cloudText),
      help('With this ticked, those lines go over the internet to that service, together with your question.'));
    const note = make('p', { className: 'note', id: 'memory-note', hidden: true });
    const workIq = make('p', { className: 'warn', id: 'memory-workiq', textContent: 'Work IQ is on now, so nothing new is kept.' });
    const damaged = make('p', { className: 'warn', id: 'memory-damaged' });
    const damagedSwitch = make('p', { className: 'warn', id: 'memory-damaged-switch', textContent: 'The file with these memory choices cannot be read, so nothing new is kept. Tick "Remember what I say" to set it again.' });
    const search = make('input', { type: 'text', id: 'memory-find', autocomplete: 'off', placeholder: 'A name or a word' });
    const days = make('select', { id: 'memory-day' });
    const searcher = make('div', {}, make('label', { className: 'field', htmlFor: 'memory-find', textContent: 'Search what is remembered' }), search,
      make('label', { className: 'field', htmlFor: 'memory-day', textContent: 'Day' }), days);
    const list = make('ul', { className: 'apps', id: 'memory-list' });
    const none = make('p', { className: 'help', id: 'memory-none' });
    const more = make('p', { className: 'help', id: 'memory-more', textContent: 'Only the newest 200 are shown here. Search or choose a day to see older ones.' });
    const thisDay = make('div', { className: 'buttons', id: 'memory-this-day' });
    const all = make('div', { className: 'buttons', id: 'memory-all' });
    list.style.marginTop = '14px';
    box.append(make('label', { className: 'tick', style: 'margin-top:12px' }, tick, make('span', {}, make('b', { textContent: 'Remember what I say' }))), onHelp,
      help("It is kept only on this computer, in CanUEven's folder. Anyone who can use your account here can read it. What looks like a password, a code or a card number is not kept."),
      help('Nothing is kept while Work IQ is on. Answers from your calendar, mail and notes are not kept, only that they were looked up.'),
      help('To take something out, say "forget that" or "forget what I said about the party" to the glasses.'),
      workIq, damagedSwitch, keeper, cloudRow, note, damaged, searcher, list, none, more, thisDay, all);

    const tell = (text, bad = false) => { note.hidden = !text; note.textContent = text; note.className = bad ? 'note bad' : 'note good'; if (text) say(text); };
    /** One thing at a time; then the memory as the computer has it. */
    async function act(route, body, done) {
      if (busy) return false;
      busy = true;
      let good = false;
      try { await post(route, body); good = true; asking = ''; tell(done); } catch (e) { tell(e.message, true); }
      busy = false;
      await load();
      return good;
    }
    async function load() {
      const mine = ++asked, query = new URLSearchParams({ ...(find.trim() ? { q: find.trim() } : {}), ...(day ? { day } : {}) }).toString();
      let got = null, why = '';
      try { got = await get(query ? `memory?${query}` : 'memory'); } catch (e) { why = e.message; }
      if (mine !== asked) return;                                     // a later search has been asked for since
      data = got;
      if (why) tell(why, true);
      if (day && got && !got.days.some((d) => d.day === day)) { day = ''; return load(); }   // its last line is gone
      draw();
    }
    const button = (textContent, className, press, label) => { const b = make('button', { type: 'button', className: `${className} small`, textContent }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', press); return b; };
    const named = (b, name) => { b.dataset.name = name; return b; };
    const focusOn = (id, name) => (list.querySelector(`[data-id="${id}"] [data-name="${name}"]`) ?? tick).focus();

    function row(line) {
      const title = make('div', { className: 'title', textContent: line.said, translate: false, style: 'white-space:pre-wrap;font-weight:400' });
      const about = [`Said ${dayOf(line.at, Date.now(), pageLanguage())}.`,
        ...(line.looked ? [' ', 'The answer was looked up, and what it said is not kept.'] : line.answer ? [' ', 'Answered:', ' ', make('span', { textContent: line.answer, translate: false })] : [])];
      const li = make('li', {}, title, make('div', { className: 'detail' }, ...about));
      li.dataset.id = line.id;
      const buttons = make('div', { className: 'row-buttons' }), short = line.said.length > 40 ? `${line.said.slice(0, 40)}...` : line.said;
      if (asking === line.id) {
        li.querySelector('.detail').textContent = "Delete it for good? It can't be brought back.";
        buttons.append(button('Delete', 'plain', async () => { if (await act('memory-delete', { id: line.id }, 'Deleted.')) tick.focus(); }, `Delete for good: ${short}`),
          named(button('Keep it', 'act', () => { asking = ''; draw(); focusOn(line.id, 'delete'); }), 'keep'));
      } else buttons.append(named(button('Delete', 'plain', () => { asking = line.id; draw(); focusOn(line.id, 'keep'); }, `Delete: ${short}`), 'delete'));
      li.append(buttons);
      return li;
    }

    /** A Delete for many: its button, or the question with a yes and a no. */
    function many(where, which, label, question, yes, body, done) {
      if (asking !== which) return where.replaceChildren(button(label, 'plain', () => { asking = which; draw(); }));
      const no = button('Keep them', 'act', () => { asking = ''; draw(); where.querySelector('button').focus(); });
      where.replaceChildren(make('span', { textContent: question }), button(yes, 'plain', async () => { find = search.value = ''; if (await act('memory-delete', body, done)) tick.focus(); }), no);
      no.focus();
    }

    function draw() {
      const lines = data?.lines ?? [], total = data?.total ?? 0, filtered = Boolean(find.trim() || day);
      tick.checked = Boolean(data?.on); tick.disabled = !data;
      onHelp.textContent = !data ? '' : data.on ? 'On. What you say to it is kept.' : total ? 'Off. Nothing new is kept. What is below stays until you delete it.' : 'Off. Nothing you say is kept.';
      keeper.hidden = !data || (!data.on && !total);
      keep.value = data?.keep ?? 'year';
      cloudRow.hidden = !data?.cloud;
      cloudText.textContent = data?.cloud ? `${data.cloud} may get remembered lines that fit my question` : '';
      cloud.checked = Boolean(data?.cloudMemory);
      workIq.hidden = !(data?.on && data.workIq);
      damagedSwitch.hidden = !data?.damagedSettings;
      damaged.hidden = !data?.damaged;
      damaged.textContent = !data?.damaged ? '' : data.damaged === 1 ? '1 line in the memory cannot be read. "Delete everything" removes it too.' : `${data.damaged} lines in the memory cannot be read. "Delete everything" removes them too.`;
      searcher.hidden = total < 2 && !filtered;
      days.replaceChildren(make('option', { value: '', textContent: 'All days' }),
        ...(data?.days ?? []).map((d) => make('option', { value: d.day, textContent: `${dateOf(`${d.day}T12:00`, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })} (${d.count})`, translate: false })));
      days.value = day;
      list.replaceChildren(...lines.map(row));
      none.hidden = !data || lines.length > 0 || (!data.on && !total);
      none.textContent = total ? 'Nothing here has those words.' : 'Nothing is remembered yet.';
      more.hidden = lines.length < 200;
      const inDay = data?.days.find((d) => d.day === day)?.count ?? 0;
      thisDay.hidden = !inDay;
      if (inDay) many(thisDay, 'day', 'Delete this day', inDay === 1 ? 'Delete the 1 line from this day for good?' : `Delete all ${inDay} lines from this day for good?`, 'Delete this day', { day }, 'That day is deleted.');
      all.hidden = !total && !data?.damaged;
      if (!all.hidden) many(all, 'all', 'Delete everything', 'Delete the whole memory for good? Only the memory goes: your notes, your papers and what apps keep stay.', 'Delete everything', { all: true }, 'Everything is deleted.');
      count(total ? `${total}${data.on ? '' : ', switched off'}` : ''); call(!data || data.on ? 'Open' : 'Switch on');
    }

    tick.addEventListener('change', () => act('memory-switch', { on: tick.checked }, tick.checked ? 'Switched on.' : 'Switched off. What was remembered is still here until you delete it.'));
    keep.addEventListener('change', () => act('memory-switch', { keep: keep.value }, 'Saved.'));
    cloud.addEventListener('change', () => act('memory-switch', { cloudMemory: cloud.checked }, 'Saved.'));
    search.addEventListener('input', () => { find = search.value; asking = ''; load(); });
    days.addEventListener('change', () => { day = days.value; asking = ''; load(); });
    shown(() => { asking = ''; tell(''); load(); });
  },
};
