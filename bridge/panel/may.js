// "What the assistant may use" in Settings: a switch for each app, each connected service and each kind of own things.
// The line is there only when the computer has that list. A switch counts at once: it is not part of what Save sends.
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
  function draw() {
    const at = box.contains(document.activeElement) ? document.activeElement.dataset.id : '', off = list.rows.filter((r) => !r.on).length;
    line.hidden = false;
    line.querySelector('.how').textContent = list.damaged ? 'Off' : off ? `${off} off` : 'All on';
    box.replaceChildren(make('p', { textContent: list.damaged ? 'What you chose here cannot be read any more, so the assistant uses nothing until you set one switch.' : off ? 'Switch off what it should leave alone.' : 'All of it is on. Switch off what it should leave alone.' }),
      make('div', {}, ...list.rows.map((r) => option(r.id, r.on && !list.damaged, make('span', { translate: false, textContent: nameOf(r) }), (on) => ({ id: r.id, on })))),
      ...(list.cloud ? [make('div', { className: 'care' }, option('cloud', list.cloudApps, make('span', { textContent: `${list.cloud} may read what my apps hold, when I ask about them` }), (on) => ({ cloudApps: on })))] : []),
      ...(error ? [make('p', { className: 'note bad', textContent: error })] : []));
    if (at) [...box.querySelectorAll('input')].find((x) => x.dataset.id === at)?.focus({ preventScroll: true });
  }
  async function set(id, body) {
    if (busy) return draw();
    busy = true; error = '';
    try { list = await post('assistant-may', body); } catch (e) { error = e.message; say(error); }
    busy = false; draw();                                                 // as it is kept now, also when that did not work
    return undefined;
  }
  for (const type of ['input', 'change']) box.addEventListener(type, (e) => e.stopPropagation());
  return async () => {
    if (busy) return;
    try { const now = await get('assistant-may'); if (!Array.isArray(now?.rows)) throw new Error('no list'); list = now; error = ''; } catch { if (!list) line.hidden = true; return; }
    draw();
  };
}
