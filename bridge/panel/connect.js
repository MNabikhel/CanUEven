// The screen Connectors: a calendar by its private address, services one signs in to, and what each
// connected one may do. What a service says about itself is put on the page as text, never as HTML.
import { make, help, makeRows } from './rows.js';
const link = (href, textContent) => make('a', { href, textContent, target: '_blank', rel: 'noopener noreferrer' });
const looksWhole = (text) => /^(?:https?|webcals?):\/\/[^\s/]+\.[^\s/]+\/\S{8,}$/i.test(text.trim());
// Enter that ends a word in a Chinese keyboard is not a press (typedEnter in panel.js)
const typedEnter = (e) => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229;
const BUSY = 'One moment: the last thing is not finished yet. Then press it again.';

/** A pasted address of a calendar: { address, say, wrong }, or null for anything else. The explanations are those of
 *  calendarAddress() in connectors/calendar.mjs, which this page cannot load: a check compares them. */
export function calendarPaste(text) {
  const s = String(text).trim();
  if (!/^(?:https?|webcals?):\/\/\S+$/i.test(s) || s.length > 2000) return null;
  let u;
  try { u = new URL(s.replace(/^webcals?:/i, 'https:')); } catch { return null; }
  const host = u.hostname, path = u.pathname, google = /(?:^|\.)google\.com$/.test(host), outlook = /(?:^|\.)(?:outlook\.(?:live|office|office365)\.com|office\.com)$/.test(host);
  const wrong = (say) => ({ address: s, say, wrong: true });
  const feed = /^webcals?:/i.test(s) || /\.ics$|\/ical\//i.test(path);
  if (google && /calendar/.test(`${host}${path}`) && !/\/ical\/.+\.ics$/.test(path)) return wrong('That is the address of a Google page, not of the calendar. In Google Calendar\'s settings, choose your calendar on the left, go down to "Secret address in iCal format" and copy that.');
  if (outlook && /calendar/.test(path) && !/\.(?:ics|html)$/i.test(path)) return wrong('That is the address of an Outlook page, not of the calendar. In Outlook on the web, open Settings, Calendar, Shared calendars, and under "Publish a calendar" copy the ICS link.');
  if (/^(?:www\.)?icloud\.com$/.test(host) && /^\/calendar/.test(path)) return wrong('That is the address of an iCloud page. In the Calendar app, share the calendar as a Public Calendar and copy the link, which begins with webcal://');
  if (!feed && !(outlook && /\/calendar\/.+\.html$/i.test(path))) return null;
  return { address: s, say: google ? 'This looks like your Google calendar.' : outlook ? 'This looks like your Outlook calendar.' : /(?:^|\.)icloud\.com$/.test(host) ? 'This looks like your iCloud calendar.' : 'This looks like a calendar address.', wrong: false };
}

/** Draws the screen in box; answers what to do each time it opens. */
export function mountConnect(box, { get, post, say, tryIt, openApp = () => {}, words = (text) => text }) {
  let all = null, busy = false, asking = '', renaming = '', opened = '', waiting = null, which = 'google', fresh = null, drawnServices = '';
  let tools = null;                                                       // what the open one can do
  const page = Math.random().toString(36).slice(2);                       // which open page the glasses' wish was given to
  const glasses = make('li', { className: 'wanted-line' }, make('span', { textContent: 'Your glasses are waiting for this.' }));
  const wanted = async () => { try { return await get(`connect-wanted?page=${page}`); } catch { return {}; } };

  const note = make('p', { className: 'note', id: 'connect-note', hidden: true });
  note.setAttribute('role', 'status');
  const tell = (text, bad = false) => { note.hidden = !text; note.textContent = text; note.className = bad ? 'note bad' : 'note'; if (text) say(text); };
  /** What is said stands where the button was pressed. */
  const noteIn = (place) => { if (note.parentElement !== place) { tell(''); place.append(note); } };
  const button = (textContent, className, press, label) => { const b = make('button', { type: 'button', className, textContent }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', press); return b; };
  /** One thing at a time. Answers what the computer answered, or null after saying what went wrong. */
  async function act(route, body, { done = '', doing = '' } = {}) {
    if (busy) { tell(BUSY, true); return null; }
    busy = true; if (doing) tell(doing);
    let r = null;
    try { r = await post(route, body); tell(done); } catch (e) { tell(e.message, true); }
    busy = false;
    return r;
  }
  async function load() { try { all = await get('connect'); } catch (e) { noteIn(box); tell(e.message, true); } draw(); }

  // ---- what is connected: only when there is something ----
  const result = make('div', { id: 'connect-done', hidden: true }), list = make('ul', { className: 'rows', id: 'connect-list' }), mine = make('div', { className: 'box', hidden: true }, result, list);

  /** Just connected: what it is good for comes first. What it may do waits behind Change. Nothing is looked up before a press. */
  function drawResult() {
    result.hidden = !fresh;
    if (!fresh) return;
    // by the name it has in the list: the person may have given none, or another one since
    const { kind, service } = fresh, name = all.list.find((c) => c.id === fresh.id)?.name ?? fresh.name, title = make('h2', { tabIndex: -1, textContent: fresh.waits ? 'Connected. Look at your glasses.' : kind === 'calendar' ? 'Your calendar is connected.' : kind === 'example' ? 'A made-up calendar and to-do list are connected.' : `${name} is connected.` });
    const row = make('div', { className: 'buttons' });
    if (kind === 'calendar' || kind === 'example') row.append(button('Open Next Meeting', 'act', () => openApp('open Next Meeting')));
    // Day Board can read only a list it knows the tools of (connectors/shared.mjs)
    else if (all.todos.includes(fresh.id)) row.append(button('Open Day Board', 'act', () => openApp('open Day Board')));
    else row.append(button('Try it', 'act', tryIt));
    result.replaceChildren(title, ...(row.firstChild.textContent !== 'Try it' ? [] : [help(service === 'home' ? `Say: in ${name}, which lights are on?` : `Say: in ${name}, find ...`)]), row);
  }
  /** what: { id, name, kind, service }, as it was just connected. */
  async function connected(what) {
    fresh = what; opened = asking = renaming = ''; tools = null;
    const r = await wanted();
    fresh.waits = r.waits === true && r.answered === what.id;
    if (r.answered) glasses.remove();
    await load(); say(result.querySelector('h2')?.textContent ?? '');
    mine.scrollIntoView({ block: 'nearest' }); result.querySelector('h2')?.focus({ preventScroll: true });
  }

  const focusOn = (id, what) => list.querySelector(`[data-id="${id}"] [data-name="${what}"]`)?.focus();
  const named = (b, what) => { b.dataset.name = what; return b; };
  const about = (c) => (c.state !== 'ready' ? (c.again ? 'Sign in again: the service does not accept the old sign-in any more.' : c.kind === 'calendar' ? 'Its address does not work any more. Disconnect it, and connect it anew below.' : 'Its key does not work any more. Disconnect it, and connect it anew below.')
    : c.kind === 'calendar' ? 'Only read, never changed' : c.kind === 'example' ? 'Made up, to try things with. Everything from it says "Sample".' : 'It asks before every change');
  const again = (c, more = '') => button('Sign in again', `act small${more}`, (e) => { const li = e.target.closest('li'); noteIn(li); signIn('connect-again', { id: c.id }, c, li); });
  function row(c) {
    const ready = c.state === 'ready', open = opened === c.id;
    const li = make('li', { className: ready ? '' : 'bad' }, make('span', { className: 'title', translate: false, textContent: c.name }), make('span', { className: 'about', textContent: about(c) }),
      !ready && c.again && !open ? again(c, ' go') : named(button(open ? 'Close' : 'Change', 'plain small go', () => (open ? close(c.id) : change(c)), `${open ? 'Close' : 'Change'}: ${c.name}`), 'change'));
    li.dataset.id = c.id;
    if (!ready && c.again && !open) li.append(make('div', { className: 'under buttons' }, named(button('Change', 'plain small', () => change(c), `Change: ${c.name}`), 'change')));
    li.querySelector('[data-name=change]').setAttribute('aria-expanded', String(open));
    if (open) li.append(inside(c));
    return li;
  }
  function close(id) { opened = asking = renaming = ''; tools = null; tell(''); draw(); focusOn(id, 'change'); }
  async function change(c) {
    opened = c.id; asking = renaming = ''; tools = null; draw(); focusOn(c.id, 'change');
    if (c.state !== 'ready') return;
    tell('Asking what it can do...');
    try { const r = await get(`connect-tools?id=${encodeURIComponent(c.id)}&fresh=1`); if (opened !== c.id) return; tools = r.tools; tell(''); } catch (e) { if (opened !== c.id) return; tell(e.message, true); all = await get('connect').catch(() => all); }
    if (!asking && !renaming) { const at = document.activeElement?.dataset?.name; draw(); if (at) focusOn(c.id, at); }
  }
  /** Under Change: its name, the end of it, and what it may do. */
  function inside(c) {
    const part = make('div', { className: 'under' }), buttons = make('div', { className: 'buttons' });
    if (c.where) part.append(make('p', { className: 'help', translate: c.kind === 'program', textContent: c.where }));
    if (asking === c.id) {
      const sure = button('Disconnect', 'plain small', async () => {
        if (waiting?.id === c.id) await stopWaiting();
        const r = await act('connect-remove', { id: c.id }, { doing: 'Disconnecting...', done: 'It is disconnected, and forgotten here.' });
        asking = opened = ''; if (r && fresh?.id === c.id) fresh = null;
        await load(); if (r) (list.querySelector('button') ?? address).focus({ preventScroll: true });
      });
      buttons.append(sure, named(button('Keep it', 'act small', () => { asking = ''; draw(); focusOn(c.id, 'off'); }), 'keep'));
      part.append(make('p', { className: 'now', textContent: c.kind === 'example' || c.kind === 'program' ? 'Disconnect it?' : c.kind === 'calendar' ? 'Disconnect it? CanUEven forgets its address. Nothing in the calendar itself changes.' : 'Disconnect it? CanUEven forgets the sign-in. Nothing in the service itself changes.' }), buttons);
    } else if (renaming === c.id) {
      const field = named(make('input', { type: 'text', value: c.name, maxLength: 40 }), 'field'); field.setAttribute('aria-label', 'Its name');
      const save = async () => { if (await act('connect-rename', { id: c.id, name: field.value }, { done: 'The name is changed.' })) { renaming = ''; await load(); focusOn(c.id, 'name'); } };
      const stop = () => { renaming = ''; draw(); focusOn(c.id, 'name'); };
      field.addEventListener('keydown', (e) => { if (typedEnter(e)) save(); else if (e.key === 'Escape' && !e.isComposing) stop(); });
      part.append(make('div', { className: 'key-row' }, field, button('Save', 'act small', save), button('Cancel', 'plain small', stop)));
    } else {
      if (c.state !== 'ready' && c.again) buttons.append(again(c));
      buttons.append(named(button('Rename', 'plain small', () => { renaming = c.id; draw(); focusOn(c.id, 'field'); }), 'name'), named(button('Disconnect', 'plain small', () => { asking = c.id; draw(); focusOn(c.id, 'keep'); }), 'off'));
      part.append(buttons, ...(tools ? [toolsOf(c)] : []));
    }
    part.append(note);
    return part;
  }
  /** What it may do, in two parts: what only looks, and what changes something. */
  function toolsOf(c) {
    const part = make('div'), own = c.kind === 'example' || c.kind === 'calendar';
    const group = (title, words, some) => {
      if (!some.length) return;
      part.append(make('h3', { textContent: title }), help(words));
      for (const t of some) {
        const tick = make('input', { type: 'checkbox', checked: t.on });
        tick.addEventListener('change', async () => {
          const r = await act('connect-tool', { id: c.id, tool: t.name, on: tick.checked }, { done: tick.checked ? 'Switched on.' : 'Switched off.' });
          if (r) { t.on = tick.checked; t.isNew = false; } else tick.checked = t.on;
        });
        const said = make('span', {}, make('b', { translate: own, textContent: t.title }));
        if (t.isNew) said.append(' ', make('span', { textContent: '(new, off until you switch it on)' }));
        if (t.about && !own) said.append(make('span', { className: 'help', style: 'display:block', translate: false, textContent: t.about.length > 200 ? `${t.about.slice(0, 200).trimEnd()}...` : t.about }));
        part.append(make('label', { className: 'tick', style: 'margin-top:12px' }, tick, said));
      }
    };
    group('It can look at', 'Used when you ask.', tools.filter((t) => t.reads));
    group('It can change', 'The glasses show exactly what will be sent, and only your tap does it. Every time.', tools.filter((t) => !t.reads));
    if (!own) part.append(help('These words come from the service, not from CanUEven.'));
    return part;
  }

  // ---- a calendar: open it, copy one address, paste it ----
  const choice = make('div', { className: 'buttons', style: 'margin-top:0' }), steps = make('ol', { className: 'steps', style: 'margin:16px 0 0' }), warns = help(''), leak = make('details', { className: 'small' }, make('summary', { textContent: 'If it leaks' }), help(''));
  choice.setAttribute('role', 'group'); choice.setAttribute('aria-label', 'Which calendar');
  const address = make('input', { type: 'password', id: 'calendar-address', autocomplete: 'off', spellcheck: false, placeholder: 'https://...' });
  const addCalendar = async () => {
    const typed = address.value.trim(); noteIn(calendarSays);
    if (!typed) { tell('Paste the address first.', true); return address.focus(); }
    if (busy) { tell(BUSY, true); return undefined; }
    const r = await act('connect-calendar', { address: typed }, { doing: 'Reading your calendar...' });
    if (r) { address.value = ''; await connected({ id: r.id, name: r.name, kind: 'calendar' }); }
    // another one was pasted while this one was being read
    else if (address.value.trim() !== typed && looksWhole(address.value)) return addCalendar();
    return undefined;
  };
  address.addEventListener('paste', () => setTimeout(() => { if (looksWhole(address.value)) addCalendar(); }));      // pasted whole: no button needed
  address.addEventListener('keydown', (e) => { if (typedEnter(e)) addCalendar(); });
  const calendarSays = make('div'), calendarIn = make('div', {}, choice, steps, make('label', { className: 'field', htmlFor: 'calendar-address', textContent: 'The address you copied' }), make('div', { className: 'key-row' }, address, button('Connect', 'act', addCalendar)), calendarSays, help('The address works like a key. It is saved on this computer only.'), warns, leak);
  const sample = make('p', { className: 'help', style: 'margin-top:14px' }, button('Just looking? Use a made-up calendar', 'link', async () => {
    noteIn(calendarSays); const r = await act('connect-example', {});
    if (r) await connected({ id: r.id, name: '', kind: 'example' });
  }));
  const calendarTitle = make('h2', { textContent: 'Your calendar' }), oneMore = make('details', { className: 'whole' }, make('summary', { textContent: 'Add one more calendar' })), calendar = make('div', { className: 'box' }, calendarTitle, calendarIn, sample);
  function drawCalendars() {
    const c = all.calendars.find((x) => x.id === which) ?? all.calendars[0], has = all.list.some((x) => x.kind === 'calendar');
    // one is connected: the way to another is one line
    if (has !== calendar.contains(oneMore)) { if (has) { calendar.replaceChildren(oneMore); oneMore.append(calendarIn); oneMore.open = false; } else calendar.replaceChildren(calendarTitle, calendarIn, sample); }
    sample.hidden = all.list.length > 0;
    choice.replaceChildren(...all.calendars.map((x) => { const b = button(x.name, x === c ? 'act small' : 'plain small', () => { which = x.id; if (note.parentElement === calendarSays) tell(''); drawCalendars(); choice.querySelector('[aria-pressed=true]').focus(); }); b.setAttribute('aria-pressed', String(x === c)); return b; }));
    steps.replaceChildren(...[...(c.open ? [link(c.open, c.link)] : []), ...c.steps.map((s) => make('span', { textContent: s }))].map((s) => make('li', {}, s)));
    warns.textContent = c.note; leak.hidden = !c.leak; leak.lastChild.textContent = c.leak;
  }

  // ---- services with a sign-in, another one by its address, a program ----
  const services = make('ul', { className: 'rows', id: 'connect-services' }), addRow = makeRows(services), rows = new Map();
  const signing = make('div', { className: 'warn', hidden: true }); signing.setAttribute('role', 'status');
  const others = make('div', { className: 'box' }, make('h2', { textContent: 'To-dos, notes and more' }), help('You sign in at the service. CanUEven never sees your password. Not yet tried with real accounts.'), services);

  /** Connects a service. When it wants a sign-in, the browser opens it, and this waits for it. at: where it was pressed. */
  async function signIn(route, body, { name, service = '' }, at) {
    if (waiting) await stopWaiting();
    // opened now, while the click counts: a browser blocks a page that opens later by itself
    const page = window.open('', '_blank');
    if (page) { try { page.opener = null; page.document.title = 'CanUEven'; page.document.body.textContent = words(`One moment: asking ${name} where to sign in...`); } catch { /* only words */ } }
    const r = await act(route, body, { doing: `Asking ${name}...` });
    if (r?.state !== 'sign-in') { page?.close(); if (r) await connected({ id: r.id, name: r.name ?? name, kind: 'web', service }); return Boolean(r); }
    tell('');
    const mark = waiting = { flow: r.flow, id: body.id };
    if (page) page.location.href = r.url;
    else await post('connect-open', { flow: r.flow }).catch(() => {});
    // an unknown service may name anybody's sign-in: say whose account it would get
    const ending = (h) => String(h).split(':')[0].split('.').slice(-2).join('.'), foreign = route === 'connect-service' && !body.service && r.at && ending(r.at) !== ending(r.host);
    at.append(signing); signing.hidden = false;
    signing.replaceChildren(make('b', { textContent: `Sign in to ${name} in your browser` }), make('p', { className: 'now', textContent: `You sign in at ${r.host}. Check that name at the top of the page before you type anything, and come back here when it says so. Closed that page? Open it again, or press Stop.` }),
      ...(foreign ? [make('p', { className: 'now', textContent: `This sign-in lets ${r.at} use your account at ${r.host}. Go on only if you trust both.` })] : []),
      make('div', { className: 'buttons' }, (() => { const a = link(r.url, 'Open the sign-in page again'); a.addEventListener('click', () => post('connect-open', { flow: r.flow }).catch(() => {})); return a; })(), button('Stop', 'plain small', stopWaiting)));
    signing.scrollIntoView({ block: 'nearest' }); say(`Sign in to ${name} in your browser.`);
    while (waiting === mark) {
      await new Promise((ok) => { setTimeout(ok, 1500); });
      if (waiting !== mark) break;
      let f; try { f = await get(`connect-flow?flow=${r.flow}`); } catch (e) { f = { state: 'failed', error: e.message }; }
      if (f.state === 'waiting' || f.state === 'connecting') continue;
      waiting = null; signing.hidden = true;
      if (f.state === 'done') await connected({ id: f.id, name, kind: 'web', service }); else { noteIn(signing.parentElement ?? box); tell(f.error, true); note.scrollIntoView({ block: 'center' }); }
    }
    return true;
  }
  async function stopWaiting() { const w = waiting; waiting = null; signing.hidden = true; if (w) { await post('connect-stop', { flow: w.flow }).catch(() => {}); tell(w.id ? 'The sign-in was stopped. Nothing was changed.' : 'The sign-in was stopped. Nothing is connected.'); } }

  const field = (id, label, props = {}) => { const el = make('input', { type: 'text', id, spellcheck: false, autocomplete: 'off', ...props }); return { el, row: [make('label', { className: 'field', htmlFor: id, textContent: label }), el] }; };
  /** Once: the rows stay as they are, so that what was typed in one is not lost. */
  function addServices() {
    for (const s of all.services) {
      const go = (row, body) => { noteIn(row.li); return signIn('connect-service', { service: s.id, ...body }, { name: s.name, service: s.id }, row.li); };
      if (!s.typed) { rows.set(s.id, addRow({ id: `connect-to-${s.id}`, name: s.name, mine: true, about: s.about, label: 'Connect', spoken: s.name, press: (row) => go(row) })); continue; }
      const where = make('input', { type: 'text', value: s.typed, spellcheck: false }); where.dataset.prefilled = '1'; where.setAttribute('aria-label', 'Its address');
      const row = addRow({ id: `connect-to-${s.id}`, name: s.name, mine: true, about: s.about, label: 'Connect', spoken: s.name, inside: make('div', {}, make('ol', { className: 'steps' }, ...s.steps.map((x) => make('li', {}, make('span', { textContent: x })))), make('div', { className: 'key-row' }, where, button('Connect', 'act', () => go(row, { address: where.value })))) });
      rows.set(s.id, row);
    }
    const url = field('connect-address', 'Its connector address', { placeholder: 'https://mcp.example.com/mcp' }), title = field('connect-name', 'A name to say to the glasses, such as "Linear"', { maxLength: 40 }), key = field('connect-key', 'Its key, only if the service gave you one', { type: 'password', autocomplete: 'new-password' });
    const byAddress = addRow({ id: 'connect-other', name: 'Another service', about: 'By its address', label: 'Connect', spoken: 'Another service', inside: make('div', {}, help('Many services can be connected to an AI. Search their help pages for the word "MCP": there you find the address to paste here. Connect only services you trust. An account from work is your company\'s to allow: ask before you connect one.'), ...url.row, ...title.row, ...key.row,
      make('div', { className: 'buttons' }, button('Connect', 'act', async () => {
        noteIn(byAddress.li);
        if (!url.el.value.trim()) { tell('Write the address first.', true); url.el.focus(); return; }
        if (await signIn('connect-service', { address: url.el.value, name: title.el.value, key: key.el.value }, { name: title.el.value.trim() || 'The service' }, byAddress.li)) { url.el.value = title.el.value = key.el.value = ''; byAddress.show(false); }
      }))) });
    const command = field('connect-command', 'The whole command that starts it'), agreed = make('input', { type: 'checkbox', id: 'connect-agreed' });
    const program = addRow({ id: 'connect-program', name: 'A program on this computer', about: 'For people who write programs', label: 'Connect', spoken: 'A program on this computer', inside: make('div', {}, help('It runs as you do, and can read and change everything you can. Never paste a command from somebody you do not trust.'), ...command.row,
      make('div', { className: 'warn' }, make('label', { style: 'margin-top:0' }, agreed, make('span', { textContent: 'I know this program and trust it with everything on this computer.' }))),
      make('div', { className: 'buttons' }, button('Start and connect it', 'act', async () => {
        noteIn(program.li);
        const r = await act('connect-program', { command: command.el.value, agreed: agreed.checked }, { doing: 'Starting it...' });
        if (r) { command.el.value = ''; agreed.checked = false; program.show(false, false); await connected({ id: r.id, name: r.name, kind: 'program' }); }
      }))) });
  }
  function drawServices() {
    if (!rows.size) addServices();
    const there = new Set(all.list.map((c) => c.service).filter(Boolean)), key = [...there].join();
    if (key === drawnServices) return;
    drawnServices = key;
    for (const s of all.services) { const row = rows.get(s.id); row.button.hidden = there.has(s.id); row.line.textContent = there.has(s.id) ? 'Connected.' : s.about; if (there.has(s.id) && row.open) row.show(false, false); }
  }

  // ---- who sees it ----
  const safe = make('input', { type: 'checkbox', id: 'connect-encrypted' }), cloud = make('input', { type: 'checkbox', id: 'connect-cloud' }), cloudText = make('span'), cloudRow = make('div', {}, make('label', { className: 'tick', style: 'margin-top:16px' }, cloud, cloudText), help('Without this, only your calendar and simple to-do questions are answered: those need no AI. Questions that need one are not, and nothing is sent.'));
  const work = help('Work IQ is on, so questions about "my calendar" and "my next meeting" go to Work IQ. To ask something connected here, say its name: "Ask My calendar about tomorrow".');
  const reads = help('The AI reads it only when your question needs that. LM Studio may keep that question in its own log.');
  const seen = make('div', { className: 'box' }, make('h2', { textContent: 'Who sees it' }), help('The service gets only the words needed to look something up, such as "wifi note".'), help('Its answer goes to your glasses through the phone. CanUEven does not save it. An app you allowed to look can keep what it saw.'), reads, cloudRow, work,
    make('label', { className: 'tick', style: 'margin-top:16px' }, safe, make('span', {}, 'Show it only over an encrypted connection', make('span', { className: 'help', style: 'display:block', textContent: 'On ordinary Wi-Fi these answers are not encrypted. This also applies to apps that looked there.' }))));
  safe.addEventListener('change', async () => { noteIn(seen); if (!await act('connect-set', { encryptedOnly: safe.checked }, { done: safe.checked ? 'Shown only over an encrypted connection.' : 'Shown over any connection.' })) safe.checked = !safe.checked; });
  cloud.addEventListener('change', async () => { noteIn(seen); if (!await act('connect-set', { cloudOk: cloud.checked }, { done: cloud.checked ? `${all.cloud} may read what your services answer.` : `${all.cloud} is not shown anything from your services.` })) cloud.checked = !cloud.checked; });

  function draw() {
    calendar.hidden = others.hidden = seen.hidden = !all;                 // nothing is said about them before it is known
    if (!all) return;
    if (list.contains(note)) mine.append(note);                          // the rows are written anew; what was said stays
    const under = list.contains(signing);                                // and so does a sign-in that is waited for, with its Stop
    list.replaceChildren(...all.list.map(row));
    if (under) (list.querySelector(`[data-id="${waiting?.id}"]`) ?? mine).append(signing);
    mine.hidden = !all.list.length && !(note.parentElement === mine && !note.hidden);
    drawResult(); drawCalendars(); drawServices();
    safe.checked = all.encryptedOnly; work.hidden = !all.workIq;
    cloudRow.hidden = !all.cloud; reads.hidden = Boolean(all.cloud); cloud.checked = Boolean(all.cloud) && all.cloudOk === all.cloud;
    if (all.cloud) cloudText.textContent = `Let ${all.cloud} read what my services answer, to answer my questions`;
  }
  // ---- a paste outside a field: an address of a calendar goes into its field; any other text is left alone ----
  document.addEventListener?.('paste', (e) => {
    if (!box.offsetParent || !address.offsetParent || e.target.closest?.('input, textarea, [contenteditable], dialog')) return;
    const said = calendarPaste(e.clipboardData?.getData('text') ?? '');
    if (!said) return;
    e.preventDefault(); address.value = said.address; noteIn(calendarSays); tell(said.say, said.wrong); address.scrollIntoView({ block: 'nearest' });
  });

  /** The glasses asked for something: to its row, with the button to press. */
  async function show({ kind, service }) {
    await load();
    if (!all) return;
    let at = null, line = glasses;
    if (kind === 'calendar') {
      if (calendar.contains(oneMore)) oneMore.open = true;
      at = [...calendarIn.querySelectorAll('button')].find((b) => b.textContent === 'Connect');
      line = make('p', { className: 'wanted-line now' }, glasses.firstChild.cloneNode(true));
      calendarIn.querySelector('.wanted-line')?.remove(); calendarIn.prepend(line);
    } else {
      // without a name: the group's first rows are the to-do services
      const row = rows.get(service) ?? rows.get('todoist') ?? [...rows.values()][0];
      if (!row) return;
      if (row.inside) row.show(true, false);
      row.li.before(line);
      at = row.inside ? [...row.inside.querySelectorAll('button')].find((b) => b.textContent === 'Connect') : row.button;
    }
    if (!at) return;
    at.classList.remove('plain'); at.classList.add('act');
    line.scrollIntoView({ block: 'start' }); at.scrollIntoView({ block: 'nearest' }); at.focus({ preventScroll: true });
  }

  box.append(mine, calendar, others, seen); draw();
  const opening = () => { asking = renaming = opened = ''; fresh = null; if (!waiting) tell(''); load(); };
  opening.show = show; opening.wanted = wanted;
  // nobody waits any more: the lines that said so go
  opening.unwanted = () => { for (const line of document.querySelectorAll('.wanted-line')) line.remove(); };
  return opening;
}
