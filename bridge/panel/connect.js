// The screen Connectors: a calendar by its private address, services one signs in to, and what each
// connected one may do. What a service says about itself is put on the page as text, never as HTML.
const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
const help = (textContent) => make('p', { className: 'help', textContent });
const link = (href, textContent) => make('a', { href, textContent, target: '_blank', rel: 'noopener noreferrer' });
const looksWhole = (text) => /^(?:https?|webcals?):\/\/[^\s/]+\.[^\s/]+\/\S{8,}$/i.test(text.trim());

/** Draws the screen in box; answers what to do each time it opens. */
export function mountConnect(box, { get, post, say, tryIt, openApp = () => {}, build = () => {}, pictures = async () => [] }) {
  let all = null, busy = false, asking = '', renaming = '', waiting = null, which = 'google';
  const opened = new Map();                                               // id -> its tools, while they are shown

  const note = make('p', { className: 'note', id: 'connect-note', hidden: true });
  note.setAttribute('role', 'status');
  const tell = (text, bad = false) => { note.hidden = !text; note.textContent = text; note.className = bad ? 'note bad' : 'note good'; if (text) say(text); };
  const button = (textContent, className, press, label) => { const b = make('button', { type: 'button', className, textContent }); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', press); return b; };
  /** One thing at a time. Answers what the computer answered, or null after saying what went wrong. */
  async function act(route, body, { done = '', doing = '' } = {}) {
    if (busy) { tell('One moment: the last thing is not finished yet. Then press it again.', true); return null; }
    tell2('');
    busy = true; if (doing) tell(doing);
    let r = null;
    try { r = await post(route, body); tell(done); } catch (e) { tell(e.message, true); }
    busy = false;
    return r;
  }
  async function load() { try { all = await get('connect'); } catch (e) { all = null; tell(e.message, true); } draw(); }

  // ---- what is connected ----
  const list = make('ul', { className: 'checks', id: 'connect-list' }), none = help('Nothing is connected yet. Start with your calendar, below.');
  const mine = make('div', { className: 'box' }, make('h2', { textContent: 'Connected', tabIndex: -1 }), none, list, note);

  function row(c) {
    const ready = c.state === 'ready', name = make('span', { className: 'title', textContent: c.name });
    const li = make('li', { className: ready ? 'ok' : 'bad' }, make('span', { className: 'mark' }), name, make('span', { className: 'detail', textContent: !ready ? (c.again ? 'Sign in again: the service does not accept the old sign-in any more.' : `Its ${c.kind === 'calendar' ? 'address' : 'key'} does not work any more. Disconnect it, and connect it anew below.`) : c.kind === 'example' ? 'Made up, to try things with. Everything from it says "Sample".' : c.kind === 'calendar' ? `A calendar, only to look at. From ${c.where}.` : c.where }));
    li.dataset.id = c.id;
    const buttons = make('div', { className: 'buttons' }), fix = make('div', { className: 'fix' }, buttons);
    li.append(fix);
    if (asking === c.id) {
      li.querySelector('.detail').textContent = c.kind === 'example' || c.kind === 'program' ? `Disconnect ${c.name}?` : `Disconnect ${c.name}? CanUEven forgets ${c.kind === 'calendar' ? 'its address' : 'the sign-in'}. Nothing in ${c.name} itself changes.`;
      buttons.append(button('Disconnect', 'plain small', async () => {
        const r = await act('connect-remove', { id: c.id }, { doing: 'Disconnecting...', done: `${c.name} is disconnected, and forgotten here.` });
        asking = ''; opened.delete(c.id); await load();
        if (r) mine.querySelector('h2').focus();
      }), button('Keep it', 'act small', () => { asking = ''; draw(); focusOn(c.id, 'off'); }));
      return li;
    }
    if (renaming === c.id) {
      const field = make('input', { type: 'text', value: c.name, maxLength: 40 }); field.setAttribute('aria-label', 'Its name');
      const save = async () => { if (await act('connect-rename', { id: c.id, name: field.value }, { done: 'The name is changed.' })) { renaming = ''; await load(); focusOn(c.id, 'name'); } };
      const stop = () => { renaming = ''; draw(); focusOn(c.id, 'name'); };
      field.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') stop(); });
      name.replaceWith(field); buttons.append(button('Save', 'act small', save), button('Cancel', 'plain small', stop));
      return li;
    }
    const named = (b, what) => { b.dataset.name = what; return b; };
    const shows = opened.has(c.id), more = named(button(shows ? 'Hide what it can do' : 'What it can do', 'plain small', () => { if (shows) { opened.delete(c.id); draw(); focusOn(c.id, 'tools'); } else openTools(c.id); }, `${shows ? 'Hide what' : 'What'} ${c.name} can do`), 'tools');
    more.setAttribute('aria-expanded', String(shows));
    if (!ready && c.again) buttons.append(button('Sign in again', 'act small', () => signIn('connect-again', { id: c.id }, c.name), `Sign in to ${c.name} again`)); else if (ready) buttons.append(more);
    buttons.append(named(button('Rename', 'plain small', () => { renaming = c.id; draw(); list.querySelector(`[data-id="${c.id}"] input`)?.focus(); }, `Rename ${c.name}`), 'name'),
      named(button('Disconnect', 'plain small', () => { asking = c.id; draw(); list.querySelector(`[data-id="${c.id}"] .act`)?.focus(); }, `Disconnect ${c.name}`), 'off'));
    if (shows) fix.append(toolsOf(c));
    return li;
  }
  const focusOn = (id, what) => list.querySelector(`[data-id="${id}"] [data-name="${what}"]`)?.focus();

  /** said: what was just done; it stays to be read. */
  async function openTools(id, said = '') {
    if (!said) tell('Asking what it can do...');
    try { opened.set(id, (await get(`connect-tools?id=${encodeURIComponent(id)}&fresh=1`)).tools); if (!said) tell(''); } catch (e) { tell(e.message, true); await load(); return; }
    draw(); if (said) mine.scrollIntoView({ block: 'nearest' }); focusOn(id, 'tools');
  }
  /** What it can do, in two parts: what only looks, and what changes something. */
  function toolsOf(c) {
    const tools = opened.get(c.id), part = make('div');
    const group = (title, about, some) => {
      if (!some.length) return;
      part.append(make('h3', { textContent: title }), help(about));
      for (const t of some) {
        const tick = make('input', { type: 'checkbox', checked: t.on });
        tick.addEventListener('change', async () => {
          const r = await act('connect-tool', { id: c.id, tool: t.name, on: tick.checked }, { done: `${t.title}: ${tick.checked ? 'on' : 'off'}.` });
          if (r) { t.on = tick.checked; t.isNew = false; } else tick.checked = t.on;
        });
        const words = make('span', {}, make('b', { textContent: t.title }));
        if (t.isNew) words.append(' (new, off until you switch it on)');
        if (t.about && c.kind !== 'example' && c.kind !== 'calendar') words.append(make('span', { className: 'help', style: 'display:block', textContent: t.about.length > 200 ? `${t.about.slice(0, 200).trimEnd()}...` : t.about }));
        part.append(make('label', { className: 'tick', style: 'margin-top:12px' }, tick, words));
      }
    };
    group('It can look at', 'Used when you ask.', tools.filter((t) => t.reads));
    group('It can change', 'The glasses show exactly what will be sent, and only your tap does it. Every time.', tools.filter((t) => !t.reads));
    if (c.kind !== 'example' && c.kind !== 'calendar') part.append(help(`These words come from ${c.name}, not from CanUEven.`));
    return part;
  }

  // ---- a calendar: open it, copy one address, paste it ----
  const choice = make('div', { className: 'buttons' }), steps = make('ol', { className: 'steps', style: 'margin:18px 0 0' }), warns = help('');
  choice.setAttribute('role', 'group'); choice.setAttribute('aria-label', 'Which calendar');
  const address = make('input', { type: 'password', id: 'calendar-address', autocomplete: 'off', spellcheck: false, placeholder: 'https://...' });
  const addCalendar = async () => {
    const typed = address.value.trim();
    if (!typed) { tell2('Paste the address first.', true); return address.focus(); }
    if (busy) { tell2('One moment: something else is not finished yet. Then try again.', true); return undefined; }
    tell(''); tell2('Reading your calendar...');
    busy = true;
    try {
      const r = await post('connect-calendar', { address: typed });
      address.value = ''; tell2('');
      tell(`${r.name} is connected${r.events ? `, with ${r.events} ${r.events === 1 ? 'entry' : 'entries'}` : ', and has nothing in it yet'}. Ask the glasses "What is on my calendar today?"`);
      busy = false; await load(); mine.scrollIntoView({ block: 'nearest' }); mine.querySelector('h2').focus({ preventScroll: true });
    } catch (e) { tell2(e.message, true); }
    busy = false;
    // another one was pasted while this one was being read
    if (address.value.trim() !== typed && looksWhole(address.value)) return addCalendar();
    return undefined;
  };
  const calendarNote = make('p', { className: 'note', hidden: true }); calendarNote.setAttribute('role', 'status');
  const tell2 = (text, bad = false) => { calendarNote.hidden = !text; calendarNote.textContent = text; calendarNote.className = bad ? 'note bad' : 'note'; };
  address.addEventListener('paste', () => setTimeout(() => { if (looksWhole(address.value)) addCalendar(); }));      // pasted whole: no button needed
  address.addEventListener('keydown', (e) => { if (e.key === 'Enter') addCalendar(); });
  const calendar = make('div', { className: 'box' }, make('h2', { textContent: 'Add your calendar' }), help('No sign-in and no account. CanUEven can only look at it, never change it.'), choice, steps,
    make('label', { className: 'field', htmlFor: 'calendar-address', textContent: 'The address you copied' }), make('div', { className: 'key-row' }, address, button('Connect', 'act', addCalendar)), calendarNote, warns);
  function drawCalendars() {
    const c = all.calendars.find((x) => x.id === which) ?? all.calendars[0];
    choice.replaceChildren(...all.calendars.map((x) => { const b = button(x.name, x === c ? 'act small' : 'plain small', () => { which = x.id; tell2(''); drawCalendars(); choice.querySelector('[aria-pressed=true]').focus(); }); b.setAttribute('aria-pressed', String(x === c)); return b; }));
    steps.replaceChildren(...[...(c.open ? [make('span', {}, link(c.open, c.link), '.')] : []), ...c.steps.map((s) => make('span', { textContent: s }))].map((s) => make('li', {}, s)));
    warns.textContent = `${c.note} The address works like a key: it is saved on this computer only, and never shown again.`;
  }

  // ---- services with a sign-in ----
  const services = make('ul', { className: 'checks', style: 'margin-top:18px' });
  const signing = make('div', { className: 'warn', hidden: true }); signing.setAttribute('role', 'status');
  const others = make('div', { className: 'box' }, make('h2', { textContent: 'Add another service' }),
    help('You sign in at the service itself, in your browser. CanUEven never sees your password. The makers of CanUEven have read how each of these connects, but have not tried them with a real account.'), signing, services);

  /** Connects a service. When it wants a sign-in, the browser opens it, and this waits for it. */
  async function signIn(route, body, name) {
    if (waiting) await stopWaiting();
    // opened now, while the click counts: a browser blocks a page that opens later by itself
    const page = window.open('', '_blank');
    if (page) { try { page.opener = null; page.document.title = 'CanUEven'; page.document.body.textContent = `One moment: asking ${name} where to sign in...`; } catch { /* only words */ } }
    const r = await act(route, body, { doing: `Asking ${name}...` });
    if (r?.state !== 'sign-in') { page?.close(); if (r) { const said = `${r.name ?? name} is connected. Look at what it can do.`; tell(said); await load(); if (r.id) openTools(r.id, said); } else note.scrollIntoView({ block: 'center' }); return Boolean(r); }
    tell('');
    const mark = waiting = { flow: r.flow };
    if (page) page.location.href = r.url;
    else await post('connect-open', { flow: r.flow }).catch(() => {});
    // an unknown service may name anybody's sign-in: say whose account it would get
    const ending = (h) => String(h).split(':')[0].split('.').slice(-2).join('.'), foreign = route === 'connect-service' && !body.service && r.at && ending(r.at) !== ending(r.host);
    signing.hidden = false;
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
      if (f.state === 'done') { const said = `${name} is connected. Look at what it can do.`; tell(said); await load(); if (f.id) openTools(f.id, said); } else { tell(f.error, true); note.scrollIntoView({ block: 'center' }); }
    }
    return true;
  }
  async function stopWaiting() { const w = waiting; waiting = null; signing.hidden = true; if (w) { await post('connect-stop', { flow: w.flow }).catch(() => {}); tell('The sign-in was stopped. Nothing is connected.'); } }

  function drawServices() {
    const there = new Set(all.list.map((c) => c.service).filter(Boolean));
    services.replaceChildren(...all.services.map((s) => {
      const fix = make('div', { className: 'fix' }), li = make('li', { className: there.has(s.id) ? 'ok' : '' }, make('span', { className: 'mark' }), make('span', { className: 'title', textContent: s.name }), make('span', { className: 'detail', textContent: s.about }), fix);
      if (there.has(s.id)) { fix.append(help('Connected.')); return li; }
      if (!s.typed) { fix.append(button('Connect', 'plain small', () => signIn('connect-service', { service: s.id }, s.name), `Connect ${s.name}`)); return li; }
      const where = make('input', { type: 'text', value: s.typed, spellcheck: false }); where.setAttribute('aria-label', `The address of your ${s.name}`);
      const set = make('details', { style: 'margin-top:0;border-top:0;padding-top:0' }, make('summary', { textContent: `Connect ${s.name}` }), make('ol', { className: 'steps' }, ...s.steps.map((x) => make('li', {}, make('span', { textContent: x })))), make('div', { className: 'key-row' }, where, button('Connect', 'act small', () => signIn('connect-service', { service: s.id, address: where.value }, s.name))));
      fix.append(set);
      return li;
    }));
  }

  // ---- by address, a program, the sample ----
  const field = (id, label, props = {}) => { const el = make('input', { type: 'text', id, spellcheck: false, autocomplete: 'off', ...props }); return { el, row: [make('label', { className: 'field', htmlFor: id, textContent: label }), el] }; };
  const url = field('connect-address', 'Its connector address', { placeholder: 'https://mcp.example.com/mcp' }), title = field('connect-name', 'A name to say to the glasses, such as "Linear"', { maxLength: 40 }), key = field('connect-key', 'Its key, only if the service gave you one', { type: 'password', autocomplete: 'new-password' });
  const byAddress = make('details', {}, make('summary', { textContent: 'Another service, by its address' }), help('Many services can be connected to an AI. Search their help pages for the word "MCP": there you find the address to paste here. Connect only services you trust. An account from work is your company\'s to allow: ask before you connect one.'), ...url.row, ...title.row, ...key.row,
    make('div', { className: 'buttons' }, button('Connect', 'act', async () => {
      if (!url.el.value.trim()) { tell('Write the address first.', true); url.el.focus(); return undefined; }
      if (await signIn('connect-service', { address: url.el.value, name: title.el.value, key: key.el.value }, title.el.value.trim() || 'the service')) url.el.value = title.el.value = key.el.value = '';
      return undefined;
    })));
  const command = field('connect-command', 'The whole command that starts it'), agreed = make('input', { type: 'checkbox', id: 'connect-agreed' });
  const program = make('details', {}, make('summary', { textContent: 'A program on this computer' }), help('For people who write programs. It runs as you do, and can read and change everything you can. Never paste a command from somebody you do not trust.'), ...command.row,
    make('div', { className: 'warn' }, make('label', { style: 'margin-top:0' }, agreed, make('span', { textContent: 'I know this program and trust it with everything on this computer.' }))),
    make('div', { className: 'buttons' }, button('Start and connect it', 'act', async () => {
      const r = await act('connect-program', { command: command.el.value, agreed: agreed.checked }, { doing: 'Starting it...' });
      if (r) { command.el.value = ''; agreed.checked = false; const said = `${r.name} is connected.`; tell(said); await load(); openTools(r.id, said); } else note.scrollIntoView({ block: 'nearest' });
    })));
  const sample = button('Try it with a made-up calendar', 'plain small', async () => { if (await act('connect-example', {}, { done: 'A made-up calendar and to-do list are connected. Ask "What is on my calendar today?"' })) { await load(); mine.scrollIntoView({ block: 'nearest' }); } });
  const sampleRow = make('div', { className: 'buttons' }, sample, button('Ask a question', 'plain small', tryIt));
  const more = make('div', { className: 'box' }, make('h2', { textContent: 'More' }), byAddress, program);
  // what a connected calendar or to-do list is good for: an app that is here already, and one of your own
  const next = make('div', { id: 'connect-next' });
  const USES = [
    ['calendar', 'next-meeting', 'Open Next Meeting', 'open Next Meeting', 'Build an app with your calendar', 'An app that shows my next two meetings and counts down to them'],
    ['todos', 'day-board', 'Open Day Board', 'open Day Board', 'Build an app with your to-do list', 'My to-do list, where a tap ticks something off'],
  ];
  let nextDrawn = '';
  async function drawNext() {
    const has = all.list.length ? (await get('own-apps').catch(() => null))?.has ?? [] : [], uses = USES.filter(([kind]) => has.includes(kind)), key = uses.map(([kind]) => kind).join();
    if (key === nextDrawn) return;
    nextDrawn = key;
    const looks = uses.length ? await pictures(uses.map(([, id]) => id)).catch(() => []) : [];
    if (key !== nextDrawn) return;
    next.replaceChildren(...uses.map(([, id, open, text, own, wish]) => {
      const look = looks.find((l) => l.id === id), row = make('div', { className: 'use' }, ...(look ? [look.canvas] : []), make('div', { className: 'buttons' }, ...(look ? [button(open, 'act small', () => openApp(text))] : []), button(own, 'plain small', () => build(wish))));
      if (look) setTimeout(look.paint);
      return row;
    }));
  }
  mine.append(next, sampleRow);

  // ---- who sees it ----
  const safe = make('input', { type: 'checkbox', id: 'connect-encrypted' }), cloud = make('input', { type: 'checkbox', id: 'connect-cloud' }), cloudText = make('span'), cloudRow = make('div', {}, make('label', { className: 'tick', style: 'margin-top:16px' }, cloud, cloudText), help('Without this, only your calendar and simple to-do questions are answered: those need no AI. Questions that need one are not, and nothing is sent.'));
  const work = help('Work IQ is on, so questions about "my calendar" and "my next meeting" go to Work IQ. To ask something connected here, say its name: "Ask My calendar about tomorrow".');
  const seen = make('div', { className: 'box' }, make('h2', { textContent: 'Who sees it' }), help('To look something up, CanUEven sends the service the words that takes, such as "wifi note". What it answers goes from this computer to your glasses, through the phone. CanUEven does not save it or log it. The AI you chose in Settings on this computer, or on another one at home, reads it only when your question needs that; LM Studio may write that question into its own log.'), work,
    make('label', { className: 'tick', style: 'margin-top:16px' }, safe, make('span', { textContent: 'Show it only over an encrypted connection' })), help('On ordinary Wi-Fi, answers travel to the phone unencrypted. With this ticked, what is connected is shown only when the phone is connected "From anywhere", and so are apps that have looked there.'), cloudRow);
  safe.addEventListener('change', async () => { if (!await act('connect-set', { encryptedOnly: safe.checked }, { done: safe.checked ? 'Shown only over an encrypted connection.' : 'Shown over any connection.' })) safe.checked = !safe.checked; });
  cloud.addEventListener('change', async () => { if (!await act('connect-set', { cloudOk: cloud.checked }, { done: cloud.checked ? `${all.cloud} may read what your services answer.` : `${all.cloud} is not shown anything from your services.` })) cloud.checked = !cloud.checked; });

  function draw() {
    if (!all) return;
    list.replaceChildren(...all.list.map(row)); none.hidden = all.list.length > 0;
    sampleRow.hidden = false; sample.hidden = all.list.length > 0; sampleRow.lastChild.hidden = !all.list.length;
    drawCalendars(); drawServices(); drawNext();
    safe.checked = all.encryptedOnly; work.hidden = !all.workIq;
    cloudRow.hidden = !all.cloud; cloud.checked = Boolean(all.cloud) && all.cloudOk === all.cloud;
    cloudText.textContent = `Let ${all.cloud} read what my services answer, to answer my questions`;
  }
  box.append(mine, calendar, others, more, seen);
  return () => { asking = renaming = ''; if (!waiting) tell(''); load(); };
}
