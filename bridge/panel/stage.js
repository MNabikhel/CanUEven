// My things: the talks (points or a script to speak from), and any text sent to the glasses as pages.
import { pointLines, readPoint, countSpoken } from '../glasses/stage-follow.js';
import { pixelsOf } from '../glasses/text.js';
import { make as el } from './rows.js';

const button = (textContent, className, onclick) => el('button', { type: 'button', textContent, className, onclick });
let fields = 0;
function field(label, input, help = '') {
  input.id = `stage-${++fields}`;
  const parts = [el('label', { className: 'field', htmlFor: input.id, textContent: label }), input];
  if (help) { const h = el('p', { className: 'help', id: `${input.id}-help`, textContent: help }); input.setAttribute('aria-describedby', h.id); parts.push(h); }
  return parts;
}
function noteLine(page) {
  const p = el('p', { className: 'note', hidden: true });
  return { p, say(text, kind = '') { p.textContent = text; p.className = `note ${kind}`; p.hidden = !text; if (text) page.say(text); } };
}

/** Sends something and says how far it has got, until the glasses show it. */
let sending = 0;
async function sendAndWatch(page, body, note) {
  const mine = ++sending;
  try {
    const { id } = await page.post('stage-send', body);
    note.say('Sent. Waiting for the glasses...');
    for (let i = 0; mine === sending; i++) {
      await new Promise((r) => { setTimeout(r, i < 20 ? 500 : 2000); });
      const { state } = await page.get(`stage-sent?id=${id}`);
      if (mine !== sending) break;
      if (state === 'shown') return note.say('It is on the glasses now.', 'good');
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
    let editing = '', asked = '';                                          // the talk in the form; the talk that is about to be deleted
    const list = el('ul', { className: 'apps talks' }), note = noteLine(page), formNote = noteLine(page);
    const title = el('input', { type: 'text', maxLength: 60, autocomplete: 'off' }), minutes = el('input', { type: 'text', inputMode: 'numeric', maxLength: 3, autocomplete: 'off' });
    minutes.style.maxWidth = '90px';
    const text = el('textarea', { rows: 9, spellcheck: true }), count = el('p', { className: 'help' });
    const pick = (value, name, about) => el('label', { className: 'choice' }, el('input', { type: 'radio', name: 'stage-kind', value, checked: value === 'points', onchange: draw }), el('b', { textContent: name }), el('span', { textContent: about }));
    const kinds = el('div', { className: 'choices' }, pick('points', 'Points', 'One on each line. You can say them in any order and in your own words.'), pick('script', 'Script', 'The whole text, word for word. It moves along as you read.'));
    kinds.setAttribute('role', 'radiogroup'); kinds.setAttribute('aria-label', 'What kind of talk');
    const kind = () => kinds.querySelector('input:checked').value;
    const help = el('p', { className: 'help' });
    const heading = el('h3', { textContent: 'Write a new talk', tabIndex: -1 });
    const cancel = button('Cancel', 'plain', () => { fill(); formNote.say(''); heading.focus(); });
    const form = el('div', {}, heading, ...field('Name', title), kinds, ...field('Your points', text), help, count, ...field('Minutes you have', minutes, 'The glasses show the time that is left. Leave it empty to count up.'),
      el('div', { className: 'buttons' }, button('Save', 'act', () => save()), cancel), formNote.p);
    kinds.style.marginTop = '16px';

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
      cancel.hidden = !editing;
      heading.textContent = editing ? 'Change this talk' : 'Write a new talk';
    }
    /** What is in the form, to see whether something would be lost. */
    const written = () => JSON.stringify([title.value, text.value, minutes.value, kind()]);
    let before = '';
    function change(t) {
      const go = () => { fill(t); formNote.say(''); title.focus(); };
      if (written() === before || !text.value.trim()) return go();
      formNote.say('You have not saved what you wrote here.', 'bad');
      const save1 = button('Save it first', 'act small', async () => { if (await save()) go(); }), away = button('Throw it away', 'plain small', go);
      formNote.p.append(' ', save1, ' ', away); save1.focus();
    }
    function fill(t = null) {
      editing = t?.id ?? '';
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
        const saved = await page.post('stage-save', { id: editing || undefined, title: title.value, kind: kind(), minutes: Number(m || 0), text: text.value });
        fill(); await load();
        formNote.say(`"${saved.title}" is saved.`, 'good');
        return true;
      } catch (e) { formNote.say(e.message, 'bad'); return false; } finally { saving = false; }
    }
    async function remove(t) {
      try {
        await page.post('stage-delete', { id: t.id });
        if (editing === t.id) fill();
        asked = ''; await load(); note.say(`"${t.title}" is deleted.`, 'good'); heading.focus();
      } catch (e) { note.say(e.message, 'bad'); }
    }
    let shown = [];
    function drawList() {
      page.count(shown.length || '');
      list.replaceChildren(...shown.map((t) => {
        const n = t.bad ? 'This file cannot be read as a talk.' : t.kind === 'script' ? `Script, ${countSpoken(t.text)} words` : pointLines(t.text).length === 1 ? '1 point' : `${pointLines(t.text).length} points`;
        const row = (name, look, what, fn) => { const b = button(name, `${look} small`, fn); b.setAttribute('aria-label', `${name}: ${t.title}`); b.dataset.what = `${what}-${t.id}`; return b; };
        const again = (what) => { drawList(); list.querySelector(`[data-what="${what}-${t.id}"]`)?.focus(); };
        const buttons = asked === t.id ? [row('Delete', 'plain', 'yes', () => remove(t)), row('Keep it', 'act', 'keep', () => { asked = ''; again('delete'); })]
          : t.bad ? [row('Delete', 'plain', 'delete', () => { asked = t.id; again('keep'); })] : [row('Open on the glasses', 'plain', 'open', () => sendAndWatch(page, { id: t.id }, note)), row('Change', 'plain', 'change', () => change(t)),
            row('Delete', 'plain', 'delete', () => { asked = t.id; again('keep'); })];
        return el('li', {}, el('span', { className: 'title', textContent: t.title, translate: false }), el('span', { className: 'detail' }, ...(asked === t.id ? ['Delete this talk? It cannot be brought back.'] : [n, ...(t.minutes ? [' · ', `${t.minutes} min`] : [])])), el('span', { className: 'row-buttons' }, ...buttons));
      }));
    }
    async function load() {
      try { shown = (await page.get('stage-talks')).talks; drawList(); } catch (e) { note.say(e.message, 'bad'); }
    }
    text.addEventListener('input', draw);
    box.append(el('p', { className: 'help', textContent: 'Your points or your script move along as you talk. Say "open my talk" to the glasses.' }), list, note.p, form);
    fill();
    page.shown(load);
  },
};

/** Open on top of the screen: a field and one button. */
export const send = {
  id: 'send',
  mount(box, page) {
    const text = el('textarea', { rows: 3, id: 'things-send-text' }), note = noteLine(page), about = el('p', { className: 'help', id: 'things-send-about', textContent: 'Paste any text. It opens on the glasses at once, as pages you turn with a swipe. It is not saved.' });
    text.setAttribute('aria-label', 'Text'); text.setAttribute('aria-describedby', about.id); text.style.marginTop = '12px';
    box.append(el('h2', { textContent: 'Send to glasses' }), about, text, el('div', { className: 'buttons' }, button('Send', 'act', () => sendAndWatch(page, { text: text.value }, note))), note.p);
  },
};
