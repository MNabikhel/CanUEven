// My things: the talks (points or a script to speak from), and any text sent to the glasses as pages.
import { pointLines, readPoint, countSpoken } from '../glasses/stage-follow.js';
import { pixelsOf } from '../glasses/text.js';
import { make as el, press, askBeforeLeaving } from './rows.js';

const button = (textContent, onclick, label = '') => press(textContent, onclick, false, label);
let fields = 0;
function field(label, input, help = '') {
  input.id = `stage-${++fields}`;
  const parts = [el('label', { className: 'small soft over', htmlFor: input.id, textContent: label }), el('div', { className: 'field plain' }, input)];
  if (help) { const h = el('p', { className: 'small soft', id: `${input.id}-help`, textContent: help }); input.setAttribute('aria-describedby', h.id); parts.push(h); }
  return parts;
}
function noteLine(page) {
  const p = el('p', { className: 'note', hidden: true });
  return { p, say(text, kind = '') { p.textContent = text; p.className = `note ${kind}`; p.hidden = !text; if (text) page.say(text); } };
}

/** Sends something and says how far it has got, until the glasses show it. */
let sending = 0;
async function sendAndWatch(page, body, note, shown = () => {}) {
  const mine = ++sending;
  try {
    const { id } = await page.post('stage-send', body);
    note.say('Sent. Waiting for the glasses...');
    for (let i = 0; mine === sending; i++) {
      await new Promise((r) => { setTimeout(r, i < 20 ? 500 : 2000); });
      const { state } = await page.get(`stage-sent?id=${id}`);
      if (mine !== sending) break;
      if (state === 'shown') { shown(); return note.say('It is on the glasses now.', 'good'); }
      if (state === 'page') return note.say('It is open on the phone page, but no glasses are connected there. It opens on the glasses if they connect within ten minutes.', 'bad');
      if (state === 'gone') return note.say('The glasses did not show it within ten minutes, so it was forgotten. Open CanUEven in the Even app on the phone, then send it again.', 'bad');
      if (i === 12) note.say('Still waiting. Open CanUEven in the Even app on the phone, with the phone unlocked. If a talk or a recording is under way on the glasses, this comes after it, if that ends within ten minutes.');
    }
    note.say('');
  } catch (e) { note.say(e.message, 'bad'); }
}

export const talks = {
  id: 'talks', name: 'Talks', about: 'Speak without notes',
  mount(box, page) {
    let editing = '', asked = '', opened = null;                           // the talk in the form; the talk that is about to be deleted; editing as it was opened
    const list = el('ul', { className: 'things talks' }), note = noteLine(page), formNote = noteLine(page);
    const title = el('input', { type: 'text', maxLength: 60, autocomplete: 'off' }), minutes = el('input', { type: 'text', inputMode: 'numeric', maxLength: 3, autocomplete: 'off' });
    const text = el('textarea', { rows: 9, spellcheck: true }), count = el('p', { className: 'small soft' });
    const pick = (value, name, about) => el('label', { className: 'option' }, el('input', { type: 'radio', name: 'stage-kind', value, checked: value === 'points', onchange: draw }), el('span', { textContent: name }, el('small', { textContent: about })));
    const kinds = el('div', {}, pick('points', 'Points', 'One on each line. Any order, in your own words.'), pick('script', 'Script', 'The whole text, word for word.'));
    kinds.setAttribute('role', 'radiogroup'); kinds.setAttribute('aria-label', 'What kind of talk');
    const kind = () => kinds.querySelector('input:checked').value;
    const help = el('p', { className: 'small soft' });
    const heading = el('h3', { textContent: 'Write a new talk', tabIndex: -1 });
    const cancel = button('Cancel', () => { fill(); formNote.say(''); open(false); });
    const form = el('div', { hidden: true }, heading, ...field('Name', title), kinds, ...field('Your points', text), help, count, ...field('Minutes you have', minutes, 'The glasses show the time left, or the time passed if this is empty.'),
      el('div', { className: 'buttons' }, button('Save', () => save()), cancel), formNote.p);
    const write = button('Write a talk', () => { open(true); title.focus(); }), done = noteLine(page);
    /** The form, or the button that opens it. */
    const open = (on) => { form.hidden = !on; write.hidden = on; if (!on) write.focus(); };

    function draw() {
      const script = kind() === 'script', label = form.querySelector(`label[for="${text.id}"]`);
      label.textContent = script ? 'Your script' : 'Your points';
      help.textContent = script ? 'Notes to yourself in [square brackets] are shown and not expected to be said.'
        : 'If you may say a point differently, add those words after a | sign:  Costs | budget, price';
      const n = countSpoken(text.value), chinese = (text.value.match(/[\u3400-\u9fff]/g) ?? []).length > n / 2, lines = pointLines(text.value).length;
      const long = Math.max(1, Math.round(n / (chinese ? 210 : 135)));
      const pace = long === 1 ? 'about 1 minute at a calm pace.' : `about ${long} minutes at a calm pace.`;
      count.replaceChildren(...(!text.value.trim() ? [] : script ? [chinese ? `${n} characters:` : `${n} words:`, ' ', pace]
        : [lines === 1 ? '1 point.' : `${lines} points.`, ...(pointLines(text.value).some((l) => pixelsOf(readPoint(l).show) > 1900) ? [' ', 'One is very long: the glasses show about 200 letters of it.'] : [])]));
      heading.textContent = editing ? 'Change this talk' : 'Write a new talk';
    }
    /** What is in the form, to see whether something would be lost. */
    const written = () => JSON.stringify([title.value, text.value, minutes.value, kind()]);
    let before = '';
    function change(t) {
      const go = () => { fill(t); formNote.say(''); form.hidden = false; write.hidden = true; title.focus(); };
      if (written() === before || !text.value.trim()) return go();
      formNote.say('You have not saved what you wrote here.', 'bad');
      const save1 = button('Save it first', async () => { if (await save()) go(); }), away = button('Throw it away', go);
      formNote.p.append(' ', save1, ' ', away); save1.focus();
    }
    function fill(t = null) {
      editing = t?.id ?? '';
      opened = t;
      title.value = t?.title ?? ''; text.value = t?.text ?? ''; minutes.value = t?.minutes || '';
      kinds.querySelector(`input[value="${t?.kind ?? 'points'}"]`).checked = true;
      before = written();
      draw();
    }
    let saving = false;                                                     // a double click would keep the talk twice
    async function save() {
      if (saving) return false;
      formNote.say('');
      const m = minutes.value.trim();
      if (m && !/^\d+$/.test(m)) { formNote.say('Write whole minutes, such as 10.', 'bad'); minutes.focus(); return false; }
      saving = true;
      try {
        const saved = await page.post('stage-save', { id: editing || undefined, title: title.value, kind: kind(), minutes: Number(m || 0), text: text.value, was: editing ? opened : undefined });
        if (saved.changed) {                                               // saved somewhere else since: a second Save is meant
          opened = saved.now; await load();
          formNote.say('This talk was changed somewhere else, so it was not saved. Your words are still here. Press Save again to put them in its place, or Cancel to keep the other one.', 'bad');
          return false;
        }
        fill(); await load(); open(false);
        done.say(`"${saved.title}" is saved.`, 'good');
        return true;
      } catch (e) { formNote.say(e.message, 'bad'); return false; } finally { saving = false; }
    }
    async function remove(t) {
      try {
        await page.post('stage-delete', { id: t.id });
        if (editing === t.id) { fill(); open(false); }
        asked = ''; await load(); note.say(`"${t.title}" is deleted.`, 'good'); write.focus();
      } catch (e) { note.say(e.message, 'bad'); }
    }
    let shown = [];
    function drawList() {
      page.count(shown.length || '');
      list.replaceChildren(...shown.map((t) => {
        const n = t.bad ? 'This file cannot be read as a talk.' : t.kind === 'script' ? `Script, ${countSpoken(t.text)} words` : pointLines(t.text).length === 1 ? '1 point' : `${pointLines(t.text).length} points`;
        const row = (name, what, fn) => { const b = button(name, fn, `${name}: ${t.title}`); b.dataset.what = `${what}-${t.id}`; return b; };
        const again = (what) => { drawList(); list.querySelector(`[data-what="${what}-${t.id}"]`)?.focus(); };
        const buttons = asked === t.id ? [row('Delete', 'yes', (e) => { if (e?.detail > 1) return; remove(t); }), row('Keep it', 'keep', () => { asked = ''; again('delete'); })]
          : t.bad ? [row('Delete', 'delete', () => { asked = t.id; again('keep'); })] : [row('Open on the glasses', 'open', () => sendAndWatch(page, { id: t.id }, note)), row('Change', 'change', () => change(t)),
            row('Delete', 'delete', () => { asked = t.id; again('keep'); })];
        return el('li', {}, el('b', { className: 'title', textContent: t.title, translate: false }), el('span', { className: 'small soft line' }, ...(asked === t.id ? ['Delete this talk? It cannot be brought back.'] : [n, ...(t.minutes ? [' · ', `${t.minutes} min`] : [])])), el('span', { className: 'buttons' }, ...buttons));
      }));
    }
    async function load() {
      try { shown = (await page.get('stage-talks')).talks; drawList(); } catch (e) { note.say(e.message, 'bad'); }
    }
    text.addEventListener('input', draw);
    box.append(el('p', { textContent: 'Your points or your script move along as you talk. Say "open my talk" to the glasses.' }), list, note.p, done.p, write, form);
    fill();
    askBeforeLeaving(() => written() !== before && Boolean(editing || title.value.trim() || text.value.trim()));
    page.shown(load);
  },
};

/** Open on top of the screen: a field and one button. */
export const send = {
  id: 'send',
  mount(box, page) {
    const text = el('textarea', { rows: 1, id: 'things-send-text', placeholder: 'A text to read on the glasses' }), note = noteLine(page), about = el('p', { className: 'small soft', id: 'things-send-about', textContent: 'Opens on the glasses at once. It is not saved.' });
    text.setAttribute('aria-describedby', about.id);
    // one line until more is pasted or written; then as tall as the words, up to a few
    const fit = () => { if (!text.style) return; text.style.height = 'auto'; text.style.height = `${Math.min(text.scrollHeight, 200)}px`; };
    text.addEventListener('input', fit);
    // once it was shown it does not stay in the box; what was written meanwhile does
    const go = () => { const sent = text.value; return sendAndWatch(page, { text: sent }, note, () => { if (text.value === sent) { text.value = ''; fit(); } }); };
    box.append(el('h2', {}, el('label', { htmlFor: text.id, textContent: 'Send to glasses' })), el('div', { className: 'field tall' }, text, button('Send', go)), about, note.p);
  },
};
