// The card "From your glasses" on Home: texts put on this computer from the glasses, to copy where they are needed
// (features/desk.mjs holds them). With no text there is no card, and an open page shows a new one by itself.
//
// A text leaves the card only once it was really copied. It stands on the page as plain text, never as HTML and never in
// a field (a browser may keep what stands in a field), and goes nowhere else: not to storage, the console, the title or the address.
//
//   mountDesk(place, { post, say })     place: an empty <section hidden>, which this file shows, fills and hides
//     post(name, body)                  this computer's own address "pc/name"
//     say(text)                         read out by a screen reader, from a line outside place
//     news(n)                           after each look: how many texts came while this page was open and were not seen yet
//
// Looks come from the page's style sheet (the new design's .pair .btn .text .soft .small .buttons .arrive: no card, no
// line, no blue); what stands in STYLE is layout only.
//
// A text whose words were changed comes back under a new id. A page that has not looked since can still copy the old
// words; the computer then answers {ok: false} to "copied", and the card says so instead of "Copied.".
import { wordsIn, pageLanguage } from '../glasses/language.js';

export const EVERY_MS = 3000;              // how often an open page that can be seen looks for news
export const HIDDEN_MS = 30000;            // and behind another tab or window, where the tab's title says that a text came
const LINES = 6;                           // of a long text, until "Show all"
export const ZH = {
  'From your glasses': '来自你的眼镜', 'Copy it to where you need it. CanUEven does not send it. It stays here only until CanUEven is closed.': '复制到你需要的地方。CanUEven 不会发送。它只在关闭 CanUEven 之前留在这里。',
  'Draft for {to}': '给{to}的草稿', Draft: '草稿', 'From {name}': '来自 {name}', 'From a connected service': '来自已连接的服务', 'An answer': '一个回答', 'Your own words': '你自己的话',
  Copy: '复制', Remove: '移除', 'Show all': '显示全部', 'Show less': '收起', 'Copied.': '已复制。', 'Removed.': '已移除。', 'Put it back': '放回来',
  'Not copied yet. The text is selected: press Ctrl+C.': '还没有复制。文字已选中：请按 Ctrl+C。', 'Not copied yet. The text is selected: press Cmd+C.': '还没有复制。文字已选中：请按 Cmd+C。',
  'Copied. The text is still here too.': '已复制。文字也还留在这里。', 'Not removed. Try again.': '没有移除，请再试一次。', 'Not put back. Try again.': '没有放回来，请再试一次。',
  'It can no longer be put back.': '已经不能放回来了。', 'Not put back: 5 texts wait already. Copy or remove one first.': '没有放回来：已经有 5 段文字了。请先复制或移除一段。',
  'Copied, but this text has changed or gone. Check before you paste.': '已复制，但这段文字已经改过或不在了。粘贴前请核对。', 'This text had already changed or gone.': '这段文字此前已经改过或不在了。',
  'A new text from your glasses': '眼镜传来一段新文字',
};
const STYLE = {
  list: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '32px' }, mark: { overflowWrap: 'anywhere' },
  text: { marginTop: '4px', maxWidth: '40em', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
  short: { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: String(LINES), overflow: 'hidden' },
  long: { display: 'block', WebkitBoxOrient: '', WebkitLineClamp: '', overflow: '' },
  press: { minHeight: '44px', scrollMargin: '8px' }, went: { marginTop: '-10px' }, row: { marginTop: '8px', gap: '8px 20px' }, note: { marginTop: '8px' },
};
const make = (tag, props = {}, ...inside) => { const { style, ...rest } = props, el = Object.assign(document.createElement(tag), rest); Object.assign(el.style, style); el.append(...inside); return el; };

/** What a text is, in a few words: [English, what goes into it]. */
export function markOf({ kind, to, from }) {
  if (kind === 'draft') return to ? ['Draft for {to}', { to }] : ['Draft'];
  if (from) return from === 'connected' ? ['From a connected service'] : ['From {name}', { name: from }];
  return [kind === 'own' ? 'Your own words' : 'An answer'];
}

/** Selects all of an element's text, as a person would with the mouse. */
function select(el) { const s = document.getSelection(); s.removeAllRanges(); const r = document.createRange(); r.selectNodeContents(el); s.addRange(r); }
/** Brings something into view, only as far as it has to: at large letters what is under the keyboard can be above the window. */
const show = (el) => el.scrollIntoView?.({ block: 'nearest' });
/** Puts the keyboard there, where it can be seen. */
function goTo(el) { el.focus({ preventScroll: true }); show(el); }
/** Copies a text: true only when the browser said it did. el: where it stands on the page. CanUEven's own window and
 *  some company browsers refuse the first way; the second one is the browser's own "Copy", given the exact text. */
export async function copyText(text, el) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* refused, or not there: the other way */ }
  const s = document.getSelection(), was = Array.from({ length: s.rangeCount }, (_, i) => s.getRangeAt(i));
  const give = (e) => { e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData('text/plain', text); };
  document.addEventListener('copy', give, true);
  let ok = false;
  try { select(el); ok = document.execCommand('copy') === true; } catch { /* not copied */ } finally { document.removeEventListener('copy', give, true); }
  s.removeAllRanges(); for (const r of was) s.addRange(r);
  return ok;
}

export function mountDesk(place, { post, say = () => {}, every = EVERY_MS, hiddenEvery = HIDDEN_MS, news = () => {} }) {
  let t, backMs = 20000, asking = false, acting = 0, turn = 0, missed = 0, timer = null;
  const items = new Map(), told = new Set(), mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || '');

  // ---- words: each element remembers its own, so that another language changes them and nothing else ----
  const write = (words, el, text, values) => { words.set(el, [text, values]); el.textContent = text ? t(text, values) : ''; return el; };
  const language = () => { t = wordsIn(pageLanguage(), ZH); place.lang = pageLanguage() === 'en' ? 'en' : pageLanguage() === 'zh' ? 'zh-Hans' : 'zh-Hant'; };
  language();
  const words = new Map(), list = make('ul', { style: STYLE.list });
  const title = write(words, make('h2', { tabIndex: -1 }), 'From your glasses');
  place.replaceChildren(make('div', {}, title, write(words, make('p', { className: 'small soft' }), 'Copy it to where you need it. CanUEven does not send it. It stays here only until CanUEven is closed.')), make('div', {}, list));
  place.classList.add('pair'); place.hidden = true;
  addEventListener('page-language', () => { language(); for (const all of [words, ...[...items.values()].map((i) => i.words)]) for (const [el, [text, values]] of all) write(all, el, text, values); });
  // the same sentence twice in a row is news to a screen reader only when the line was empty in between
  const tell = (text) => { say(''); setTimeout(() => say(t(text)), 100); };

  // ---- what came and was not seen: another screen is open, or the card is further down or behind the chat ----
  let unseen = null;                                                       // ids; null: not looked yet. What waited already is no news
  const inSight = () => { if (document.hidden) return false; const r = title.getClientRects()[0]; return Boolean(r) && place.contains(document.elementFromPoint?.(r.left + 1, r.top + r.height / 2) ?? null); };
  function tellNews() {
    if (unseen?.size && inSight()) unseen.clear();
    news([...unseen ?? []].filter((id) => items.has(id) && !items.get(id).gone).length);
  }
  if (globalThis.IntersectionObserver) new IntersectionObserver(tellNews).observe(title);         // its screen was opened, or it was scrolled to

  // ---- one text ----
  const button = (item, className, text, press) => write(item.words, make('button', { type: 'button', className, style: STYLE.press, onclick: press }), text);
  const note = (item, text = '') => { write(item.words, item.note, text); item.note.hidden = !text; if (!text) return; if (inside(item.el)) show(item.note); tell(text); };
  function open(item, all) {
    item.all = all; Object.assign(item.shown.style, all ? STYLE.long : STYLE.short);
    write(item.words, item.more, all ? 'Show less' : 'Show all'); item.more.setAttribute('aria-expanded', String(all));
  }
  function build(got) {
    const item = { ...got, words: new Map(), busy: false, all: false, gone: null }, id = `desk-${got.id}`;
    const mark = write(item.words, make('h3', { id, tabIndex: -1, style: STYLE.mark }), ...markOf(got));
    item.shown = make('p', { textContent: got.text, translate: false, dir: 'auto', lang: /\p{Script=Han}/u.test(got.text) ? 'zh' : '', style: STYLE.text });   // translate: a browser that translates pages would send it away
    item.more = button(item, 'text', '', () => { open(item, !item.all); if (!item.all) show(item.more); }); item.more.hidden = true;
    item.copy = button(item, 'btn', 'Copy', () => take(item, true));
    const remove = button(item, 'text soft', 'Remove', () => take(item, false));
    item.note = make('p', { className: 'small', hidden: true, style: STYLE.note });
    for (const b of [item.more, item.copy, remove]) b.setAttribute('aria-describedby', id);
    item.parts = [mark, item.shown, make('div', {}, item.more), make('div', { className: 'buttons', style: STYLE.row }, item.copy, remove), item.note];
    item.el = make('li', { className: 'arrive' }, ...item.parts);
    item.el.addEventListener('copy', () => note(item));                    // Ctrl+C was pressed: the line that asked for it goes
    open(item, false);
    // is it cut off? Asked again whenever its size changes: another window width, larger letters, a screen that opens
    if (globalThis.ResizeObserver) { item.watch = new ResizeObserver(() => { if (!item.all && item.shown.clientHeight) item.more.hidden = item.shown.scrollHeight <= item.shown.clientHeight + 1; }); item.watch.observe(item.shown); }
    else item.more.hidden = got.text.length < 300 && got.text.split('\n').length <= LINES;
    return item;
  }

  // ---- the list ----
  const inside = (el) => el.contains(document.activeElement);
  /** The keyboard was on something that is gone: it goes on from the heading, or from the screen's when the card is gone too. */
  function refocus() {
    const to = place.hidden ? [...document.querySelectorAll('h1')].find((h) => h.getClientRects().length) : title;
    if (to && !to.hasAttribute('tabindex')) to.tabIndex = -1;
    if (to) goTo(to);
  }
  function drop(gone) {
    const lost = gone.some((i) => inside(i.el)) || (gone.length === items.size && inside(place));
    for (const i of gone) { clearTimeout(i.timer); i.watch?.disconnect(); i.el.remove(); items.delete(i.id); }
    place.hidden = !items.size;
    if (lost) refocus();
  }
  const newestFirst = () => [...items.values()].sort((a, b) => b.at - a.at);
  function draw(texts) {
    const fresh = texts.filter((x) => !told.has(x.id)), now = new Set(texts.map((x) => x.id));
    for (const x of texts) { const was = items.get(x.id); if (was && was.text !== x.text && !was.busy) drop([was]); }                      // the draft was changed on the glasses: its new words
    for (const x of texts) { const has = items.get(x.id); if (!has) items.set(x.id, build(x)); else if (has.gone && !has.busy) stay(has); }    // put back in another window
    drop([...items.values()].filter((i) => !now.has(i.id) && !i.gone && !i.busy));
    let at = list.firstChild;                                              // what stands there is not touched: somebody may be reading it
    for (const i of newestFirst()) if (i.el === at) at = at.nextSibling; else list.insertBefore(i.el, at);
    place.hidden = !items.size;
    for (const x of fresh) told.add(x.id);
    if (fresh.length) tell('A new text from your glasses');
    if (unseen) for (const x of fresh) unseen.add(x.id); else unseen = new Set();
    tellNews();
  }

  // ---- Copy, Remove, Put it back ----
  /** Sends one press to the computer. What a look said that was on its way meanwhile is out of date. */
  async function act(name, item) { acting++; try { return await post(name, { id: item.id }); } catch { return null; } finally { acting--; turn++; look(); } }
  const mine = (item) => items.get(item.id) === item;
  async function take(item, copy) {
    if (item.busy) return;
    item.busy = true; note(item);
    const copied = copy && await copyText(item.text, item.shown);
    if (!mine(item)) return;
    if (copy && !copied) {
      item.busy = false; select(item.shown);                                 // all of it, also what "Show all" would show: the page must not move away from under the button
      return note(item, `Not copied yet. The text is selected: press ${mac ? 'Cmd' : 'Ctrl'}+C.`);
    }
    const from = Date.now(), r = await act('desk-copied', item);
    item.busy = false;
    if (!mine(item)) return;
    if (!r) return note(item, copy ? 'Copied. The text is still here too.' : 'Not removed. Try again.');
    if (r.ok) return leave(item, copy ? 'Copied.' : 'Removed.', backMs - (Date.now() - from));
    // changed or gone since this page last looked: the old words leave the page, and the line stays long enough to be read
    const why = copy ? 'Copied, but this text has changed or gone. Check before you paste.' : 'This text had already changed or gone.';
    leave(item, why, 0, backMs);
    tell(why);
  }
  /** In place of the text, for as long as the computer still has it: what was done, and the way back. */
  function leave(item, text, ms, stays = 4000) {
    const had = inside(item.el) || document.activeElement === document.body, line = write(item.words, make('span', { id: `desk-gone-${item.id}`, tabIndex: -1 }), text);
    const back = button(item, 'text', 'Put it back', () => putBack(item));
    back.setAttribute('aria-describedby', line.id); back.hidden = !(ms > 0);
    item.gone = { line, back };
    item.el.replaceChildren(make('div', { className: 'buttons', style: STYLE.went }, line, back), item.note);
    if (had) goTo(back.hidden ? line : back);
    clearTimeout(item.timer); item.timer = setTimeout(() => { if (mine(item) && item.gone) over(item); }, ms > 0 ? ms : stays);
  }
  /** The line goes. A keyboard that was on it goes on beside it, at the next text's name or the one before. */
  function over(item) {
    const all = newestFirst(), at = all.indexOf(item), near = all[at + 1] ?? all[at - 1], had = inside(item.el);
    drop([item]);
    if (had && near) goTo(near.gone ? near.gone.line : near.parts[0]);       // parts[0]: a text's name
  }
  async function putBack(item) {
    if (item.busy) return;
    item.busy = true; note(item);
    const r = await act('desk-back', item);
    item.busy = false;
    if (!mine(item) || !item.gone) return;
    if (!r) return note(item, 'Not put back. Try again.');
    if (r.ok) return stay(item);
    if (r.why === 'full') return note(item, 'Not put back: 5 texts wait already. Copy or remove one first.');   // "Put it back" stays, for its time
    leave(item, 'It can no longer be put back.', 0);
  }
  function stay(item) {
    const had = inside(item.el);
    clearTimeout(item.timer); item.gone = null; note(item);
    item.el.replaceChildren(...item.parts);
    if (had) goTo(item.copy);
  }

  // ---- looking for news: one question at a time, and seldom while nobody sees the page ----
  const later = () => { if (hiddenEvery) timer = setTimeout(look, hiddenEvery); };       // 0: not at all
  async function look() {
    clearTimeout(timer);
    if (asking || acting) return;
    asking = true;
    const then = turn;
    try {
      const r = await post('desk');
      if (!Array.isArray(r?.texts)) throw new Error('no texts');
      missed = 0; backMs = r.backMs ?? backMs;
      if (then === turn && !acting) draw(r.texts);
    } catch { if (++missed >= 2) { drop([...items.values()]); tellNews(); } }                 // CanUEven has stopped, and the texts went with it
    asking = false;
    clearTimeout(timer);
    if (document.hidden) later(); else timer = setTimeout(look, then === turn ? every : 0);
  }
  document.addEventListener('visibilitychange', () => { clearTimeout(timer); if (document.hidden) later(); else look(); });
  look();
}
