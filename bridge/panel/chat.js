// The chat on the computer's screens: one line at the foot, one field, and the whole conversation when asked
// for. It draws itself inside any element and shows everything with textContent.
// What it is told comes from the routes under "chat"; what it opens and marks is in chat-places.js.
import { caught } from './caught.js';
import { show, unmark, markedNow } from './chat-places.js';
import { WORDS } from './chat-words.js';
import { STYLE } from './chat-style.js';
import { traditional } from '../glasses/traditional.js';
import { pressGuard } from '../glasses/sight.js';
import { timeText, twelve } from '../glasses/text.js';

const POLL_MS = 2000;
const styled = new WeakSet();
const make = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
function button(cls, words, press) {
  const b = make('button', cls, words);
  b.type = 'button';
  b.addEventListener('click', press);
  return b;
}
/** A class on or off, by the name alone. */
function mark(el, name, on) {
  if (!el) return;
  const rest = String(el.className ?? '').split(' ').filter((c) => c && c !== name);
  el.className = (on ? [...rest, name] : rest).join(' ');
}
const zoneNow = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch { return ''; } };
/** What a thing waiting for a yes would do, one string a line. */
const offered = (tool) => (tool.kind === 'connect'
  ? [`${tool.connector}: ${tool.title}`, ...(Array.isArray(tool.lines) ? tool.lines : [])]
  : [tool.title ?? tool.text ?? (tool.items ?? []).map((i) => i.text).join(', ')]).map(String);

// What the screen's own tools do for an order, under the names the computer gives them (assistant/own.mjs).
const PLACES = { timer: ['Timers', '计时', '計時'], focus: ['Timers', '计时', '計時'], list: ['Checklists', '清单', '清單'] };

/** hands: host, go(screen, { app? }), at() -> { screen, app? }, language(), tool(tool), shows(words) -> the screen says those words itself, confirm(tool) -> boolean or { again: tool },
 *  changed(). Gives back { did, change, look, close }. */
export function startChat({ host, go, at, language, tool = () => {}, shows = () => false, confirm = async () => false, changed = () => {}, held = async () => null, answered: toPage = () => {}, trying = () => false, needsAi = () => {}, cleared = () => {} }) {
  const t = (key) => {
    const lang = language();
    if (lang === 'en') return WORDS.en[key];
    return lang === 'zh-Hant' ? traditional(WORDS.zh[key]) : WORDS.zh[key];
  };
  let lines = [];                       // oldest first: the computer's, and those made here (local: true)
  let current = null;                   // the id of the line that is shown
  let carried = null;                   // the last timer or list change this page carried out itself: { mark, kind, stamp }
  let busy = null;                      // { said, words, stop } while a sentence is at work
  let whole = false, chat = null, gone = false;
  let version = 0;                      // counts what changed here: an older answer to "GET chat" is dropped
  let made = 0, loaded = false, shownFor = 0, screenWas = '';
  let poll = null, forgetting = null, drawn = '';
  let opening = false;                  // the chat itself is changing the screen: that is not the person going on
  const known = new Set(), measured = new Set(), away = new Set();
  const settled = new Set();            // what waited for a yes and was answered, here or on the display, by id
  const screened = new Map();           // line id -> what the screen's tool said it did with that line

  // ---- the parts that stay: the field is never made anew, so what is being typed stays ----
  const top = make('div', 'chat-top-part'), bottom = make('div', 'chat-bottom'), ends = make('div', 'chat-ends');
  const field = make('div', 'chat-field'), input = make('input'), send = button('chat-btn', '', () => (busy ? busy.stop() : submit()));
  const read = make('p', 'chat-read');
  read.setAttribute('role', 'status');
  input.type = 'text';
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('maxlength', '1000');
  input.setAttribute('enterkeyhint', 'send');
  field.append(input, send);
  // what rings or came while another screen is open: { words, press, leaves }, or null. It stays through every redraw
  let news = null;
  // Its line goes with the press, and what stood above comes down to where the pointer is: "Turn on and keep", "Do this".
  // The second half of a double click is not a press on that. The keyboard (detail 0) presses what has the focus
  let last = null;
  const twice = (e) => {
    if (!last || !e.detail || e.timeStamp - last.at > 500 || Math.hypot(e.clientX - last.x, e.clientY - last.y) > 24) return;
    last.at = e.timeStamp; e.preventDefault(); e.stopImmediatePropagation();
  };
  const newsLine = make('div', 'chat-news'), newsWords = make('span'), newsButton = button('chat-btn', '', (e) => {
    const { press, leaves } = news ?? {};
    if (e?.detail) last = { at: e.timeStamp, x: e.clientX, y: e.clientY };
    if (leaves && whole) { whole = false; draw(); }                 // the screen it opens is behind the conversation
    press?.();
  });
  newsLine.append(newsWords, newsButton);
  newsLine.hidden = true;
  bottom.append(newsLine, ends, field);
  if (!styled.has(document)) {
    styled.add(document);
    const style = make('style', '', STYLE);
    (document.head ?? document.body ?? host).append(style);
  }
  mark(host, 'chat', true);
  host.replaceChildren(top, bottom, read);

  // A key typed by hand is caught at its first letters: the ones that follow are taken out too.
  let restOfKey = 0;
  input.addEventListener('input', (e) => {
    cameAt = 0;
    const byHand = e.inputType === 'insertText' && e.data?.length === 1;
    if (byHand && Date.now() < restOfKey && /^[\w\-.:+=/]*$/.test(input.value)) { input.value = ''; restOfKey = Date.now() + 3000; typed(); return; }
    restOfKey = 0;
    if (!catchKey()) typed();
    else if (byHand) restOfKey = Date.now() + 3000;
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;          // Enter that ends a Chinese word
    e.preventDefault();
    if (e.repeat || Date.now() - cameAt < 500) return;                            // a held or second Enter was for the button before, not for what stands half-written here
    submit();
  });

  function typed() {
    const words = input.value.trim() !== '';
    mark(document.body, 'chat-typing', words);
    send.textContent = busy ? t('stop') : t('send');
    mark(send, 'chat-next', words && !busy);
    send.setAttribute('aria-disabled', String(!words && !busy));
  }
  let cameAt = 0;                                                    // when the keyboard was brought here from a button; 0 again with the first letter
  const toField = () => { if (document.activeElement !== input) cameAt = Date.now(); input.focus({ preventScroll: true }); };
  const guard = pressGuard();
  const announce = (text) => { read.textContent = ''; read.textContent = text; };

  function drawNews() {
    if (news) {
      const [words, does] = news.words(t);
      if (newsWords.textContent !== words) newsWords.textContent = words;
      if (newsButton.textContent !== does) newsButton.textContent = does;
      newsButton.setAttribute('aria-label', `${does}: ${words}`);
    }
    if (newsLine.hidden === !news) return;
    const had = newsLine.contains(document.activeElement);
    newsLine.hidden = !news;
    if (!news) { newsWords.textContent = ''; newsButton.setAttribute('aria-label', ''); }
    if (had) toField();                                             // its button had the keyboard, and is gone
  }

  // ---- what is kept here ----
  const find = (id) => lines.find((l) => l.id === id) ?? null;
  function upsert(line) {
    const i = lines.findIndex((l) => l.id === line.id);
    if (i < 0) lines.push(line); else lines[i] = line;
    known.add(line.id);
    return line;
  }
  const local = (line) => { made += 1; madeAt = Date.now(); return upsert({ id: `local-${made}`, said: '', local: true, after: lines.filter((l) => !l.local).at(-1)?.id ?? '', ...line }); };
  let madeAt = 0;                                      // when a line was last made here: a question that failed, say
  function clear() {
    version += 1;
    lines = []; current = null; whole = false;
    known.clear(); measured.clear(); screened.clear(); settled.clear(); carried = null;
    read.textContent = '';              // what is forgotten does not stay to be read out
    shownFor += 1; unmark();
    clearTimeout(forgetting);
  }

  /** A sentence about a timer or a list that has to be there already. */
  const onPage = (tool) => (tool?.kind === 'timer' && tool.do !== 'start') || (tool?.kind === 'list' && !['start', 'add'].includes(tool.do));
  function lacks(before, tool) {
    if (tool.kind === 'list') return !before?.list?.items.length;
    const name = String(tool.name ?? '').toLowerCase();
    return !before?.timers?.some((x) => (!tool.reminder || x.at || x.remind) && (!name || String(x.label ?? '').toLowerCase().includes(name)));
  }
  /** A line as it may be said. A timer or a list line is the screen's to start or stop: until its tool has said
   *  so (this page reloaded, or Stop was pressed and the line came later), and when it could not, it is not done. */
  function checked(line) {
    const tool = line.tool, one = tool?.kind === 'timer';
    // "show", "stop", "take off": only what is on this page is known here
    if (onPage(tool) && (!screened.has(line.id) || screened.get(line.id).none)) return { ...line, text: t('noneHere') };
    // a list lives only in this page: the card shows all of it, and after a reload says that it is gone
    if (tool?.kind === 'list') {
      const list = screened.get(line.id)?.list;
      if (!screened.has(line.id)) return { ...line, text: t('listGone') };
      return list ? { ...line, text: [list.title, t('listStays'), ...list.items.map((i) => `${i.done ? '✓' : '•'} ${i.text}`)].filter(Boolean).join('\n') } : line;
    }
    // reloaded, or another window: a timer that was typed lives only in the page it was set in
    if (one && tool.until && !screened.has(line.id)) return Date.now() < tool.until ? { ...line, text: t('timerGone') } : line;
    const places = tool?.kind === 'did' ? (tool.also ?? []).flatMap((a) => PLACES[a.kind] ?? []) : [];
    if (!one && !places.length) return line;
    const got = screened.get(line.id), not = (x, why = '') => `${t('notDone').replace('{x}', () => x)}${why}`.trim();
    if (one) {
      if (!got || got.refused) return { ...line, text: not(line.said, got?.refused) };
      if (!tool.until || tool.timers) return line;
      // no ticking: the moment it rings, written as in the answer above it
      const at = timeText(new Date(tool.until), { lang: language() });
      const [first, ...rest] = String(line.text).split('\n');
      return { ...line, text: [first, t('ringsAt').replace('{x}', () => at), ...rest].join('\n') };
    }
    const parts = got?.told
      ? got.told.map((r) => ({ from: r.from, ok: !r.no, text: r.no && r.own ? not(r.asked ?? r.text, r.asked ? r.text : '') : r.text }))
      : (line.parts ?? []).map((p) => (places.includes(p.from) && p.ok !== false ? { from: '', ok: false, text: not(p.text) } : p));
    const said = (p) => (p.from ? `${p.from}: ${p.text}` : p.text);
    const old = new Set((line.parts ?? []).flatMap((p) => said(p).split('\n')));                  // what is left: an answer to a question
    return { ...line, parts, text: [...parts.map(said), ...String(line.text ?? '').split('\n').filter((x) => !old.has(x))].join('\n') };
  }

  // ---- the computer ----
  async function ask(route, body, signal) {
    const res = await fetch(route, body === undefined ? { signal } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...(document.documentElement?.dataset?.shownAi ? { 'X-CanUEven-Shown': document.documentElement.dataset.shownAi } : {}) }, body: JSON.stringify(body), signal });
    if (res.ok) return res;
    const why = await res.json().catch(() => ({}));
    throw Object.assign(new Error(why.error || t('failed')), { status: res.status, said: Boolean(why.error) });
  }
  /** The lines the computer has now, with those made here kept where they were. */
  function merge(reply) {
    const theirs = reply.lines ?? [], ids = new Set(theirs.map((l) => l.id));
    const forgotten = !theirs.length && lines.some((l) => !l.local);
    const mine = forgotten ? [] : lines.filter((l) => l.local && (!l.after || ids.has(l.after)));
    const fresh = theirs.filter((l) => !known.has(l.id));
    const next = mine.filter((l) => !l.after);
    for (const line of theirs) {
      const was = find(line.id);
      next.push(was?.taken ? { ...line, back: false, taken: true } : was?.answered ? { ...line, choose: undefined, next: was.next, send: undefined, answered: true } : line, ...mine.filter((l) => l.after === line.id));
    }
    lines = next;
    for (const l of theirs) known.add(l.id);
    chat = reply;
    for (const line of fresh) {
      // news (an app is ready), or what a stopped sentence had already done
      if (loaded && !busy && (!line.said || line.said === find(current)?.said)) { current = line.id; announce(spoken(checked(line))); }
    }
    if (current && !find(current)) current = null;
    loaded = true;
    clearTimeout(forgetting);
    // what only this page holds goes with the idle time too, also when the computer holds nothing
    const until = reply.until > 0 ? reply.until : reply.keepsMs > 0 && lines.some((l) => l.local) ? madeAt + reply.keepsMs : 0;
    if (until > 0) forgetting = setTimeout(() => { if (!busy) { clear(); draw(); } }, Math.max(0, until - Date.now()));
  }
  async function look() {
    if (gone) return;
    moved();
    const before = version;
    try {
      const reply = await (await ask('chat')).json();
      if (gone || before !== version || busy) { again(); return; }
      merge(reply);
    } catch { /* CanUEven has stopped: the page says so */ }
    draw();
    again();
  }
  function again() {
    clearTimeout(poll);
    const working = chat?.work?.length || find(current)?.work;
    if (!gone && working) poll = setTimeout(look, POLL_MS);
  }

  // ---- where the screen is ----
  const where = () => { const now = at() ?? {}; return `${now.screen ?? ''} ${now.app ?? ''}`; };
  /** Gone on by hand: the line goes to Earlier and the mark goes. */
  function moved() {
    if (opening) return;
    const now = where();
    if (screenWas && now !== screenWas && !busy) { current = null; whole = false; shownFor += 1; unmark(); screenWas = now; draw(); }
    screenWas = now;
  }
  async function open(place, values) {
    const turn = ++shownFor;
    whole = false;
    draw();
    // the screen this opens is not the person's doing
    const goThere = (screen, more) => { opening = true; try { go(screen, more); } finally { opening = false; } screenWas = where(); };
    const found = await show(place, values, goThere, { at, wanted: () => turn === shownFor && !gone, below: host.offsetHeight ?? 0 });
    if (turn === shownFor) screenWas = where();
    return found || turn !== shownFor || gone ? true : false;
  }
  /** A reply to a sentence, or to a press: shown, and the screen goes to its place. */
  async function arrived(line, { move = true } = {}) {
    version += 1;
    if (move && line.tool) {
      // what this page had before, for a sentence about a timer or a list: it may run on the glasses, which this page cannot see
      const kind = ['timer', 'list'].includes(line.tool.kind) ? line.tool.kind : '';
      const before = kind ? await held() : null;
      let done;
      opening = true;
      try { done = tool(line.tool); } finally { opening = false; }
      screenWas = where();
      const ran = await done !== false, after = kind ? await held() : null;
      // whether it changed anything here: not when it was refused, named nothing that is there, or asked which was meant
      const stamp = after?.marks?.[kind] ?? '', changed = Boolean(stamp) && stamp !== (before?.marks?.[kind] ?? '');
      const undone = line.tool.do === 'undo';
      if (ran) screened.set(line.id, { told: line.tool.told, refused: line.tool.refused, none: undone ? !changed : onPage(line.tool) && lacks(before, line.tool), list: kind === 'list' ? after?.list : null });
      if (kind) carried = ran && changed && !undone ? { mark: line.mark, kind, stamp } : null;
      // a card that started a timer or list lines here: "undo" for it is for this page
      else if (line.tool.kind === 'did' && line.mark) carried = ran ? { mark: line.mark } : null;
      if (gone) return;
    }
    upsert(line);
    current = line.id;
    whole = false;
    const place = line.press?.place ?? line.show?.place;
    // a control that is not on the screen just now is not said to be there
    if (move && place) {
      // what was done stays said, also when the place it names does not come
      if (await open(place, line.show?.values) === false && line.show && !line.tool && !line.ran) { line = { ...line, text: t('notThere') }; upsert(line); }
    } else { shownFor += 1; unmark(); }
    screenWas = where();
    draw();
    const now = checked(line);
    if (!(move && line.tool && shows(now.text))) announce(spoken(now));
  }
  const doing = (e) => t(e.kind === 'kept' ? 'keepIt' : 'doIt');
  /** What a screen reader hears of a line: its words, and what there is to say yes to. */
  const spoken = (line) => [line.text, ...(line.parts ?? []).map((p) => (p.from ? `${p.from}: ${p.text}` : p.text)).filter((x) => !String(line.text).split('\n').includes(x)),
    ...(line.next ?? []).flatMap((e) => [...offered(e), doing(e)]), ...(line.send && !line.answered ? [t('sendIt'), t('dont')] : []), ...(line.choose ?? []).slice(0, 3).map((c) => c.label)].join('\n');
  const failed = (error, said = '') => arrived(local({ said, text: error?.said ? error.message : t(error?.status ? 'failed' : 'lost') }), { move: false });

  // ---- what a person does ----
  function catchKey() {
    const company = caught(input.value);
    if (!company) return false;
    input.value = '';                   // before anything else: it is sent nowhere and kept nowhere
    typed();
    const values = company === 'other' ? undefined : { company };
    arrived(local({ said: t('keySaid'), text: t('key'), press: { place: 'answers.key', notice: 'N1' }, ...(values ? { show: { place: 'answers.key', values } } : {}) }));
    toField();
    return true;
  }
  function submit() {
    if (busy || catchKey()) return;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    say(text);
  }
  async function say(text, anyway = false) {          // anyway: held back as something to keep, and its button was pressed
    if (busy) return;
    const stopper = new AbortController();
    const mine = { said: text, words: '', stopped: false };
    mine.stop = () => { mine.stopped = true; stopper.abort(); };
    busy = mine;
    version += 1;
    current = null; whole = false; shownFor += 1; unmark();
    draw();
    toField();
    let line = null, error = null;
    try {
      // what this page's glasses hold: "take milk off the list" typed below is about it, and an app may be waiting for words
      const has = await held();
      // "undo" reaches a timer or a list only when this page made that change and nothing has touched it since
      const around = carried && (!carried.kind || has?.marks?.[carried.kind] === carried.stamp) ? { ...has.around, did: carried.mark } : has?.around;
      const res = await ask('chat/say', { text, language: language(), zone: zoneNow(), hour12: twelve(), at: { ...(at() ?? {}), ...(around?.list || around?.talk || around?.timers || around?.alarms || around?.did ? { around } : {}), ...(settled.size ? { settled: [...settled].slice(-40) } : {}) }, ...(anyway ? { anyway: true } : {}) }, stopper.signal);
      const reader = res.body.getReader(), decoder = new TextDecoder();
      for (let rest = ''; ;) {
        const { value, done } = await reader.read();
        const parts = (rest + decoder.decode(value, { stream: !done })).split('\n');
        rest = done ? '' : parts.pop();
        for (const part of parts) {
          if (!part.trim()) continue;
          const got = JSON.parse(part);
          if (got.t === 'words') { mine.words = got.text; if (busy === mine) draw(); }
          else if (got.t === 'line') line = got.line;
          else if (got.t === 'error') error = Object.assign(new Error(got.error), { said: true });
        }
        if (done) break;
      }
    } catch (e) { error = e; }
    if (gone || busy !== mine) return;
    busy = null;
    if (mine.stopped && !line) {
      version += 1;
      current = local({ said: text, text: t('stopped') }).id;
      draw();
      announce(t('stopped'));
    } else if (line) {
      // words the AI wrote (they came piece by piece) are also what the glasses would show
      if ((mine.words || line.answer) && !line.tool) toPage(text, line.text);
      await arrived(line);
      if (line.needsAi) needsAi();
    }
    else await failed(error, text);
    changed();
    toField();
    look();                             // until when it is kept, and what is at work
  }
  async function change(action, values = {}) {
    try {
      const { line } = await (await ask('chat/do', { action, values, language: language() })).json();
      await arrived(line);
    } catch (e) { await failed(e); }
    changed();
    toField();                          // the button that was pressed is gone
    look();
  }
  async function did(action) {
    try {
      const { line } = await (await ask('chat/done', { action, language: language() })).json();
      await arrived(line, { move: false });
    } catch { return; }                 // it is not so: no line
    look();
  }
  async function takeBack(id) {
    const line = find(id);          // by its name: a look may have brought the line anew since it was drawn
    if (!line || line.taken) return;
    line.taken = true; line.back = false;
    draw();
    try {
      const reply = (await (await ask('chat/back', { id: line.id, language: language() })).json()).line;
      const stay = whole;
      version += 1;
      upsert({ ...reply, back: false });
      current = reply.id;
      whole = stay;
      shownFor += 1; unmark();
      draw();
      announce(reply.text);
      if (reply.tool) { opening = true; try { tool(reply.tool); } finally { opening = false; } screenWas = where(); }
    } catch (e) { line.taken = false; line.back = true; await failed(e); }
    changed();
    toField();
    look();
  }
  async function forget() {
    clear(); cleared();
    draw();
    toField();
    try { merge(await (await ask('chat/forget', {})).json()); } catch (e) { await failed(e); }
    draw();
    changed();
  }
  /** A button of the line was pressed: its offers go. */
  function answered(id) {
    const line = find(id);
    if (line) Object.assign(line, { choose: undefined, next: undefined, answered: true });
    draw();
  }
  /** The computer said no to a "Do this". With no answer at all, `unsure` is said instead. */
  function refused({ why, unsure }) {
    const said = language() === 'zh-Hant' ? traditional(why) : why;
    if (unsure) return said;
    if (/^(?:Not kept|没有记下|沒有記下)/.test(said)) return said;
    return `${t('wasNot')}${said.replace(/^(?:Not done|没有做|沒有做)[：:]\s*/, '')}`.trim();
  }
  /** "Send what your app holds?": the tap. The answer is a line of this page only, and the computer keeps none. */
  async function tapped(id, yesSend) {
    const line = find(id);
    if (!line?.send || line.answered) return;
    const ticket = line.send;
    Object.assign(line, { answered: true, send: undefined });
    draw();
    try {
      const got = await (await ask('chat/send', { ticket, send: yesSend, language: language() })).json();
      current = local({ said: line.said, text: got.reply }).id;
      draw();
      announce(got.reply);
    } catch (e) { await failed(e, line.said); }
    toField();
    look();
  }
  /** What waited for a yes was answered: it is asked nowhere here any more. */
  function settle(done) {
    if (!done) return;
    settled.add(done);
    for (const line of lines) if (line.next?.some((e) => e.id === done)) Object.assign(line, { next: line.next.filter((e) => e.id !== done), answered: true });
  }
  async function yes(id, entry) {
    const line = find(id);
    if (!line?.next) return;
    const left = line.next.filter((e) => JSON.stringify(e) !== JSON.stringify(entry));
    Object.assign(line, { next: left, answered: true });
    draw();
    let ok = false;
    try { ok = await confirm(entry); } catch { ok = false; }
    version += 1;
    if (ok !== false) settle(entry.id);                   // no answer at all: a typed yes may offer it once more
    // it changed under the question: asked again, with how it is now
    const again = ok?.again;
    current = local({ said: offered(entry)[0], text: ok?.why !== undefined ? refused(ok) : t(ok === true ? (entry.kind === 'kept' ? 'kept' : 'done') : !again && entry.kind === 'connect' ? 'unsure' : 'failed'), ...(again ? { next: [again] } : {}), ...(ok === true && entry.kind === 'kept' ? { open: { place: 'things.notes' } } : {}) }).id;
    draw();
    announce(find(current).text);
    changed();
    toField();
    look();
  }

  // ---- drawing ----
  /** The answer in paragraphs, with where its parts came from and what waits for a yes. */
  function words(said) {
    const line = checked(said);
    const box = make('div', 'chat-words');
    const parts = (line.parts ?? []).map((part) => ({ ok: part.ok, text: part.from ? `${part.from}: ${part.text}` : part.text }));
    // the answer's own lines can be the parts again: each is shown once
    box.append(...String(line.text ?? '').split('\n').filter((p) => !parts.some((part) => part.text === p)).map((p) => make('span', '', p)));
    for (const part of parts) box.append(make('span', part.ok === false ? 'chat-not' : '', part.text));
    for (const entry of line.next ?? []) {
      const one = make('div', 'chat-next-one'), what = make('div', 'chat-words');
      what.append(...offered(entry).map((s) => make('span', '', s)));
      const does = doing(entry), press = button('chat-btn', does, () => yes(line.id, entry));
      press.setAttribute('aria-label', `${does}: ${offered(entry)[0]}`);
      one.append(what, press);
      box.append(one);
    }
    return box;
  }
  /** Its buttons: take back, open, or a choice. */
  function actions(line, style) {
    if (line.send && !line.answered) {
      // a press counts only if it began once the question had stood a moment, and a held key is one press
      line.since ??= performance.now();
      const yes = button(style, t('sendIt'), () => { if (guard.counts(line.since)) tapped(line.id, true); });
      for (const type of ['keydown', 'pointerdown']) yes.addEventListener(type, (e) => guard.down(e));
      return [yes, button(style, t('dont'), () => tapped(line.id, false))];
    }
    if (line.back) return [button(style, t('back'), () => takeBack(line.id))];
    if (line.open) return [button(style, t('open'), () => { open(line.open.place, line.open.values ?? line.show?.values).then(() => { draw(); toField(); }); })];
    const some = (line.choose ?? []).slice(0, 3).map((c) => button(line.also ? 'chat-link chat-also' : style, c.label, () => { answered(line.id); if (c.anyway) ask('do/kept-ask', { text: c.anyway, company: c.company }).then((res) => res.json()).then((r) => (r.ok === false ? Promise.reject(Object.assign(new Error(language() === 'en' ? r.en : r.zh), { said: true })) : say(c.anyway, true))).catch(failed); else if (c.say) say(c.say); else change(c.do.action, c.do.values); }));
    // under an AI's answer: a small line, not a question
    return line.also && some.length ? [make('span', 'chat-inapp', t('inApp')), ...some] : some;
  }
  function closeLine() { current = null; shownFor += 1; unmark(); draw(); toField(); }
  function dock() {
    const line = busy ? null : find(current);
    const others = lines.filter((l) => l !== line).length;
    const earlier = () => button('chat-quiet', t('earlier'), () => openWhole(true));
    if (!busy && !line) {
      if (!lines.length) return [];
      const rest = make('div', 'chat-rest');
      rest.append(earlier());
      return [rest];
    }
    const came = make('div', 'chat-came'), head = make('div', 'chat-top'), nav = make('div', 'chat-top-buttons'), big = make('div', `chat-big${line?.tool || line?.next?.length ? ' chat-short' : ''}`);
    if (others) nav.append(earlier());
    if (line) nav.append(button('chat-quiet', t('close'), closeLine));
    head.append(make('span', 'chat-said', busy ? busy.said : line.said), nav);
    if (busy && !busy.words) {
      mark(big, 'chat-busy', true);
      big.append(make('span', 'chat-spin'), make('span', '', t('thinking')));
    } else big.append(words(busy ? { text: busy.words } : line));
    came.append(head, big);
    const press = line ? actions(line, 'chat-btn') : [];
    if (press.length) { const box = make('div', 'chat-actions'); box.append(...press); came.append(box); }
    return [came];
  }
  function talk() {
    const heading = make('h1', 'chat-heading', t('conversation')), list = make('ul', 'chat-talk');
    heading.setAttribute('tabindex', '-1');
    const all = [...lines, ...(busy ? [{ said: busy.said, text: busy.words || t('thinking') }] : [])];
    list.append(...all.map((line) => {
      const li = make('li'), answer = make('div');
      answer.append(words(line), ...actions(line, 'chat-link'));
      li.append(make('span', '', line.said), answer);
      return li;
    }));
    return [heading, list];
  }
  /** Three sentences to start with: on Home, while no line is shown. */
  function starts() {
    if (busy || find(current) || (at()?.screen ?? '') !== 'home' || !chat || trying()) return [];       // three others stand there then (try-first.js)
    const { ai, step } = chat.state ?? {};
    const keys = ai === 'none' ? ['lm', 'leave', 'company'] : step === 'connect' ? ['scan', 'leave', 'company'] : ['can', language() !== 'en' ? 'mandarin' : chat.state?.calendar ? 'today' : 'calendar', 'pushups'];
    const list = make('ul', 'chat-starts');
    list.append(...keys.map((key) => { const li = make('li'); li.append(button('', t(key), () => say(t(key)))); return li; }));
    return [list];
  }
  function hint() {
    const now = at() ?? {};
    if (trying()) return t('own');
    if (chat?.state?.ai === 'none') return t('setup');
    if (now.app) return t('different');
    return t(now.screen === 'settings' ? 'change' : 'need');        // a wish for an app has its own field, on Apps
  }
  /** While the conversation is open, the screen beside the chat is put away; the menu stays. */
  function putAway() {
    for (const el of away) mark(el, 'chat-away', false);
    away.clear();
    if (!whole) return;
    for (const el of host.parentElement?.children ?? []) {
      const tag = String(el.tagName ?? el.tag).toLowerCase();
      if (el === host || ['nav', 'style', 'script'].includes(tag) || / rail /.test(` ${el.className} `)) continue;
      mark(el, 'chat-away', true);
      away.add(el);
    }
  }
  function draw() {
    if (gone) return;
    const lang = language();
    host.setAttribute('lang', lang === 'en' ? 'en' : lang === 'zh' ? 'zh-Hans' : lang);
    mark(host, 'chat-whole', whole);
    putAway();
    input.placeholder = hint();
    input.setAttribute('aria-label', t('field'));
    typed();
    drawNews();
    // made anew only when something on it changed: a button that has the keyboard keeps it through a look
    const now = JSON.stringify([lang, whole, current, at(), trying(), chat?.state, busy && [busy.said, busy.words], lines, screened.size]);
    const same = now === drawn;
    drawn = now;
    if (same) return;
    // the button that has the keyboard may be made anew, or go: the keyboard moves to the new one, or to the field
    const had = document.activeElement;
    const inside = Boolean(had) && (top.contains(had) || ends.contains(had));
    const name = (b) => b.getAttribute?.('aria-label') ?? b.attrs?.['aria-label'] ?? b.textContent;
    if (whole) {
      top.replaceChildren(...talk());
      const left = make('span', '', t('notSaved'));
      left.append(button('chat-link', t('forget'), forget));
      ends.replaceChildren(left, button('chat-quiet', t('close'), () => openWhole(false)));
    } else {
      top.replaceChildren(...starts(), ...dock());
      ends.replaceChildren();
    }
    ends.hidden = !whole;
    if (inside) {
      const again = [...top.querySelectorAll('button'), ...ends.querySelectorAll('button')].find((b) => name(b) === name(had));
      if (again) again.focus({ preventScroll: true }); else toField();
    }
    if (!whole && !busy) tooLong();
  }
  /** More than four lines at this width: the conversation opens by itself, once for each answer. Not for one that the display on the
   *  page shows too: after "forget everything" the conversation is empty, and what was forgotten stands there. */
  function tooLong() {
    const line = find(current), box = top.querySelector('.chat-big');
    if (!line || !box || measured.has(line.id) || line.show || line.press || line.open || line.tool || line.next?.length || typeof getComputedStyle !== 'function') return;
    if (!box.offsetHeight) return;
    measured.add(line.id);
    if (box.offsetHeight > 4 * parseFloat(getComputedStyle(box).lineHeight) + 1) openWhole(true);
  }
  function openWhole(open) {
    whole = open;
    if (!open) current = null;
    else unmark();
    draw();
    if (!open) { toField(); return; }
    top.querySelector('h1')?.focus({ preventScroll: true });
    // the newest is at the bottom (the field sticks there, so scrolling to it would not move)
    globalThis.scrollTo?.(0, document.documentElement?.scrollHeight ?? 0);
    // one that is higher than the window is read from its beginning
    const newest = [...top.querySelectorAll('li')].at(-1);
    if (newest?.getBoundingClientRect?.().top < 0) newest.scrollIntoView?.({ block: 'start' });
  }

  // ---- the page around it ----
  const escaped = (e) => {
    if (e.key !== 'Escape' || e.isComposing || (!whole && (busy || !find(current)))) return;
    e.preventDefault();
    if (whole) openWhole(false); else closeLine();
  };
  host.addEventListener('keydown', escaped);
  const touched = (e) => {
    const place = markedNow();
    if (place && !place.contains(e.target) && !host.contains(e.target)) { shownFor += 1; unmark(); }
  };
  const clicked = (e) => {
    if (host.contains(e.target)) return;
    const menu = whole && e.target.closest?.('nav');
    setTimeout(() => { if (gone) return; if (menu) { whole = false; current = null; } moved(); draw(); }, 0);       // after the page has done it
  };
  const turned = () => { moved(); draw(); };
  document.addEventListener?.('pointerdown', touched, true);
  document.addEventListener?.('click', twice, true);
  document.addEventListener?.('click', clicked, true);
  globalThis.addEventListener?.('hashchange', turned);

  draw();
  look();

  return {
    did,
    change,
    look,
    /** A sentence was pressed on the page: the answer to the one before no longer stands here. words: only one without a button of its own. */
    rest(words = false) { const line = find(current); if (busy || whole || !line || (words && (line.choose || line.next || line.send || line.back || line.tool))) return; current = null; draw(); },
    settled(id) { settle(id); draw(); },
    /** One line for what rings or came. The page has it read out itself, but not from behind the open conversation. */
    news(now) {
      const was = news && newsWords.textContent;
      news = now;
      if (gone) return;
      drawNews();
      if (whole && now && newsWords.textContent !== was) announce(newsWords.textContent);
    },
    wipe() { clear(); draw(); },       // Work IQ went off: what it answered leaves this screen too
    close() {
      gone = true;
      busy?.stop();
      clearTimeout(poll); clearTimeout(forgetting);
      shownFor += 1; unmark();
      whole = false; putAway();
      mark(document.body, 'chat-typing', false);
      document.removeEventListener?.('pointerdown', touched, true);
      document.removeEventListener?.('click', twice, true);
      document.removeEventListener?.('click', clicked, true);
      globalThis.removeEventListener?.('hashchange', turned);
      mark(host, 'chat', false); mark(host, 'chat-whole', false);
      host.removeEventListener?.('keydown', escaped);
      host.replaceChildren();
      drawn = '';
    },
  };
}
