// "What the assistant may use" in Settings: a box to tick for each app, each connected service and each kind of own things.
// The line is there only when the computer has that list. A tick counts at once: it is not part of what Save sends.
import { make } from './rows.js';
import { traditional } from '../glasses/traditional.js';

/** line: the closed line, box: what is in it. Answers what to do each time Settings opens. language(): 'en', 'zh' or 'zh-Hant'. */
export function mountMay({ line, box, get, post, say, language = () => 'en' }) {
  let list = null, busy = false, error = '';
  const nameOf = (r) => { const lang = language(), zh = r.zh || r.name; return lang === 'en' ? r.name : lang === 'zh-Hant' ? traditional(zh) : zh; };
  const option = (id, on, words, body) => {
    const tick = make('input', { type: 'checkbox', checked: on, disabled: busy });
    tick.dataset.id = id;
    tick.addEventListener('change', () => set(id, body(tick.checked)));
    return make('label', { className: 'option' }, tick, words);
  };
  // Only while a company's model answers: the one switch that lets it see an app, after a tap (assistant/sight.mjs)
  // It stands above the list and outside it: what that line says ("All on") is about the list alone.
  const cloud = make('div', { className: 'may-cloud' });
  line.before?.(cloud);
  const cloudSwitch = () => [
    make('div', {}, option('apps-seen', list.appsSeen, make('span', { textContent: `Let ${list.cloud} see what is in your apps, when you tap Send` }), (on) => ({ appsSeen: on, company: list.cloud }))),
    make('p', { textContent: `Off: your questions take nothing from your apps. On: when a question names an app that has something saved, you are asked first, and that goes to ${list.cloud} only when you tap Send.` }),
    make('p', { className: 'note', textContent: 'One app and one question for each tap, and at most 2,000 characters. Never sent: an app switched off under What the assistant may use, one made or listened while Work IQ was on, one that has used a connected service, and your notes, papers, talks, and CanUEven\u2019s own timers, reminders and lists. What an app has saved itself can contain words of a reminder or an appointment. An app that asks the AI itself still sends its own question, also while this is off.' }),
  ];
  function draw() {
    const at = box.contains(document.activeElement) || cloud.contains?.(document.activeElement) ? document.activeElement.dataset.id : '', off = list.rows.filter((r) => !r.on).length;
    line.hidden = false;
    line.querySelector('.how').textContent = list.damaged ? 'Off' : off ? `${off} off` : 'All on';
    box.replaceChildren(...(list.damaged ? [make('p', { textContent: 'Your choices cannot be read, so the assistant uses nothing. Tick any box and the whole list is on again.' })] : []),
      make('div', {}, ...list.rows.map((r) => option(r.id, r.on && !list.damaged, make('span', { translate: false, textContent: nameOf(r) }), (on) => ({ id: r.id, on })))),
      make('p', { textContent: 'What you open yourself still works.' }),
      ...(error ? [make('p', { className: 'note bad', textContent: error })] : []));
    cloud.hidden = !list.cloud;
    cloud.replaceChildren(...(list.cloud ? [make('span', { textContent: `Your apps and ${list.cloud}` }), make('div', {}, ...cloudSwitch())] : []));
    if (at) [...cloud.querySelectorAll?.('input') ?? [], ...box.querySelectorAll('input')].find((x) => x.dataset.id === at)?.focus({ preventScroll: true });
  }
  async function set(id, body) {
    if (busy) return draw();
    busy = true; error = '';
    try { list = await post('assistant-may', body); } catch (e) { error = e.message; say(error); }
    busy = false; draw();                                                 // as it is kept now, also when that did not work
    return undefined;
  }
  for (const type of ['input', 'change']) for (const el of [box, cloud]) el.addEventListener?.(type, (e) => e.stopPropagation());
  return async () => {
    if (busy) return;
    try { const now = await get('assistant-may'); if (!Array.isArray(now?.rows)) throw new Error('no list'); list = now; error = ''; } catch { if (!list) line.hidden = cloud.hidden = true; return; }
    draw();
  };
}
