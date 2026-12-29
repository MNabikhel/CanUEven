// "Take it along" on Home: what is pasted here stands on the glasses a moment later (features/along.mjs holds it).
//
// A paste counts while Home is on the screen and no field has the keyboard; a paste into a field is never touched, and the
// clipboard is never looked at without one. Each card is painted by the code of the glasses (glasses/along-shapes.js), so the
// picture here is the picture there. The words themselves go nowhere else: not to storage, the console, the title, the address
// or the line for screen readers.
//
//   mountAlong(place, { post, say })    place: an empty <div hidden> on Home, which this file shows, fills and hides
//     post(name, body)                  this computer's own address "pc/name"
//     say(text)                         read out by a screen reader, from a line outside place
import { wordsIn, pageLanguage } from '../glasses/language.js';
import { cardOf, shapesOf, doneIn } from '../glasses/along-shapes.js';
import { MOST_CARDS, LONGEST, tidy } from '../glasses/along-kind.js';
import { paintOn } from './picture.js';

export const EVERY_MS = 3000, SOON_MS = 500, PATIENCE_MS = 10000, SETTLED_MS = 500;           // how often an open page looks: always, and while a new card is on its way; how long an answer may take; how long a new question takes no press, which was meant for the one before
export const ZH = {
  'With you: {n}': '随身带着：{n}', 'Take something along': '随身带上一段内容', 'Copy a code, an address or some figures, then press {keys} here. It stands on your glasses at once.': '复制一个号码、住址或几个数字，然后在这里按 {keys}，马上就会显示在眼镜上。',
  'Paste or write it here': '粘贴或写在这里', 'Take it along': '带上', Close: '关闭', Remove: '移除', 'Done with these': '这些用完了', 'Show as text instead': '改成文字显示', 'Show as a picture again': '恢复成图示',
  'Kept in memory only, until midnight or until CanUEven closes.': '只保存在内存里，到午夜或 CanUEven 关闭为止。', 'On its way to the phone, others on this Wi-Fi could read it.': '传到手机的途中，同一 Wi-Fi 上的其他人可能会看到。',
  'On its way to the phone, it is hidden from people who only listen, not from someone who tampers with the network.': '传到手机的途中，只是监听的人看不到内容，但篡改网络的人仍然可以。',
  'Your glasses have it.': '已经在你的眼镜上。', 'Waiting for your glasses. Open CanUEven there.': '正在等你的眼镜。请在眼镜上打开 CanUEven。',
  'This looks like a password. Send it to the glasses?': '这看起来像密码。要发到眼镜上吗？', 'Keep it here': '不发送', 'Send it': '发送', 'Not sent.': '没有发送。', 'After this one, {n} more to ask about.': '这一段之后，还有 {n} 段要问。',
  'Seven are with you already. Remove one, and the new one takes its place.': '已经带着七段内容了。移除一段，新的就会放进来。', 'Leave the new one out': '不要新的这一段',
  'That is too long. Up to 4,000 characters can be taken along. For more, use Send to glasses under My things.': '内容太长了，最多可以带 4,000 个字符。更长的请用“我的内容”里的“发到眼镜”。',
  'There is no text in that. Only text can be taken along.': '里面没有文字。只能带上文字。', 'Not taken along: CanUEven did not answer. Try it again.': '没有带上：CanUEven 没有回应。请再试一次。',
  'Not changed: CanUEven did not answer. Try it again.': '没有改动：CanUEven 没有回应。请再试一次。', 'Nothing is with you any more.': '现在没有随身带着的内容了。', 'What the glasses show': '眼镜上显示的内容',
};
const CLEAR = { scrollMarginTop: '24px', scrollMarginBottom: 'calc(var(--chat-h, 96px) + 24px)' };        // brought into view, it stands clear of the chat's line at the foot
const STYLE = {
  list: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: '24px' }, press: { minHeight: '44px' }, row: { marginTop: '4px', gap: '4px 20px' },
  line: { marginTop: '8px' }, field: { marginBottom: '24px', maxWidth: '34em' }, side: { marginTop: '12px', gap: '4px 20px' }, care: { marginBottom: '24px', maxWidth: '34em', ...CLEAR }, area: { width: '100%' },
};
const make = (tag, props = {}, ...inside) => { const { style, ...rest } = props, el = Object.assign(document.createElement(tag), rest); Object.assign(el.style, style); el.append(...inside); return el; };
const FIELDS = 'input, textarea, select, [contenteditable], dialog, iframe';

export function mountAlong(place, { post, say = () => {}, every = EVERY_MS, soon = SOON_MS, patience = PATIENCE_MS, settled = SETTLED_MS }) {
  const home = place.parentElement, mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  let t, cards = [], lang = 'en', glasses = {}, waiting = [], shows = '', missed = 0, timer = null, asking = false, turn = 0, line = Promise.resolve(), used = false, failed = null, about = null, askedAt = 0;
  // waiting: { why: 'secret' | 'full', text, from, sure, day, wipes }: texts that are not taken along yet, the first one is asked about. shows: 'field' while the field is open. used: something was taken along since this page opened. failed: was it done after all, although no answer came?
  const items = new Map(), words = new Map(), today = () => new Date().toDateString();
  /** An answer that does not come is one that failed: the next paste and the other buttons do not wait for it. */
  const answerTo = (name, body) => { let late; return Promise.race([post(name, body), new Promise((_, no) => { late = setTimeout(() => no(new Error('no answer')), patience); })]).finally(() => clearTimeout(late)); };

  // ---- words: each element remembers its own, so that another language changes them and nothing else ----
  const write = (el, text, values) => { words.set(el, [text, values]); const now = text ? t(text, values) : ''; if (el.textContent !== now) el.textContent = now; return el; };
  const language = () => { t = wordsIn(pageLanguage(), ZH); place.lang = { en: 'en', zh: 'zh-Hans' }[pageLanguage()] ?? 'zh-Hant'; };
  language();
  place.setAttribute('translate', 'no');                                    // a browser that translates pages would send the words away; panel/screens.js leaves it alone too
  const button = (className, text, press) => write(make('button', { type: 'button', className, style: STYLE.press, onclick: press }), text);
  const tell = (text, values) => { say(''); setTimeout(() => say(t(text, values)), 100); };

  const title = make('h2', { tabIndex: -1 }), state = make('p', { className: 'small soft', style: STYLE.line });
  const memory = write(make('p', { className: 'small soft', style: STYLE.line }), 'Kept in memory only, until midnight or until CanUEven closes.');
  const wifi = make('p', { className: 'small', style: STYLE.line });         // docs/security.md, "The same Wi-Fi"
  const done = button('text', 'Done with these', () => change('along-clear', {}, () => !cards.length, () => { tell('Nothing is with you any more.'); rest(); }));
  const take = button('text', 'Take something along', () => openField(true)), hint = write(make('span', { className: 'small soft' }), 'Copy a code, an address or some figures, then press {keys} here. It stands on your glasses at once.', { keys: mac ? 'Cmd+V' : 'Ctrl+V' });
  const pressed = make('div', { className: 'buttons', style: STYLE.side }, done, take, hint);
  const area = make('textarea', { id: 'along-text', rows: 3, autocomplete: 'off', spellcheck: false, style: STYLE.area });          // no spelling check: some browsers send the words to a company for it
  const label = write(make('label', { htmlFor: 'along-text', className: 'above' }), 'Paste or write it here');
  const field = make('div', { hidden: true, style: STYLE.field }, label, make('div', { className: 'field tall' }, area), make('div', { className: 'buttons', style: STYLE.side }, button('btn', 'Take it along', () => add(area.value, 'field')), button('text', 'Close', () => openField(false))));
  const ask = make('p'), more = make('p', { className: 'small soft', style: STYLE.line }), yes = button('btn', 'Send it', () => ripe() && send()), no = button('btn', 'Keep it here', () => ripe() && keep());
  const care = make('div', { className: 'care', hidden: true, style: STYLE.care }, ask, more, make('div', { className: 'buttons', style: STYLE.side }, no, yes));
  const note = make('p', { className: 'small', hidden: true, style: { ...STYLE.line, ...CLEAR } }), list = make('ul', { style: STYLE.list });
  const side = make('div', {}, title, state, memory, wifi, pressed, note), main = make('div', {}, care, field, list);
  place.replaceChildren(side, main);
  field.onkeydown = (e) => { if (e.key === 'Escape' && !area.value) { e.preventDefault(); e.stopPropagation(); openField(false); } };
  care.onkeydown = (e) => { if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault(); else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (ripe()) keep(); } };
  addEventListener('page-language', () => { language(); for (const [el, [text, values]] of [...words]) write(el, text, values); draw(); });

  const inside = (el) => el.contains(document.activeElement);
  const see = (el) => el.scrollIntoView?.({ block: 'nearest' });
  /** The keyboard goes there, and it comes into view: of a question all of it, not only its buttons. */
  function goTo(el) { el.focus({ preventScroll: true }); see(care.contains(el) ? care : el); }
  /** Where the keyboard goes when what it was on is gone. */
  const rest = () => goTo(place.hidden ? home.querySelector('h1') : waiting.length ? no : shows === 'field' ? area : cards.length ? title : take);
  const noteIs = (text = '') => { failed = null; write(note, text); note.hidden = !text; if (text) { tell(text); setTimeout(() => { if (!note.hidden) see(note); }); } };      // once it has been drawn

  // ---- what stands there ----
  function build(card) {
    const id = `along-${card.id}`, canvas = make('canvas', { id }), item = { canvas };
    canvas.setAttribute('role', 'img');
    item.as = button('text', 'Show as text instead', () => { const asText = !item.card.asText; change('along-as', { id: card.id, asText }, () => cards.find((c) => c.id === card.id)?.asText === asText); });
    item.off = button('text soft', 'Remove', () => remove(card.id));
    for (const b of [item.as, item.off]) b.setAttribute('aria-describedby', id);
    item.el = make('li', { className: 'arrive', style: CLEAR }, make('div', { className: 'lens' }, canvas), make('div', { className: 'buttons', style: STYLE.row }, item.as, item.off));
    return item;
  }
  function paintCard(item, card, at) {
    const key = JSON.stringify([card.text, card.asText, at, cards.length, lang, pageLanguage()]);
    item.card = card;
    if (item.key === key) return;
    item.key = key;
    const { words: said, ...picture } = shapesOf(cardOf(card.text, card.asText), { lang, at, of: cards.length, ticked: doneIn(card.text) });
    paintOn(item.canvas, picture, { asSeen: true });
    item.canvas.setAttribute('aria-label', `${t('What the glasses show')}: ${said.slice(0, -1).filter(Boolean).join(', ')}`);
    write(item.as, card.asText ? 'Show as a picture again' : 'Show as text instead');
    item.as.hidden = !card.asText && cardOf(card.text).kind === 'text';       // it is one already
  }
  function draw() {
    const now = new Set(cards.map((c) => c.id)), lost = [...items].some(([id, i]) => !now.has(id) && inside(i.el)), unasked = !waiting.length && !care.hidden && inside(care);
    for (const [id, i] of items) if (!now.has(id)) { i.el.remove(); words.delete(i.as); words.delete(i.off); items.delete(id); }
    for (const card of cards) if (!items.has(card.id)) items.set(card.id, build(card));
    let next = list.firstChild;                                               // the newest first; what stands there already is not moved
    for (const card of [...cards].reverse()) { const { el } = items.get(card.id); if (el === next) next = next.nextSibling; else list.insertBefore(el, next); }
    cards.forEach((card, at) => paintCard(items.get(card.id), card, at));    // once it stands on the page: its green comes from there
    const n = cards.length, waits = waiting[0], daily = home.dataset.state === 'daily';
    if (n) { write(title, 'With you: {n}', { n }); write(state, glasses.all ? 'Your glasses have it.' : glasses.there ? '' : 'Waiting for your glasses. Open CanUEven there.'); }
    for (const el of [title, state, memory, done, list]) el.hidden = !n;
    state.hidden ||= !state.textContent;
    write(wifi, glasses.way === 'sealed' ? 'On its way to the phone, it is hidden from people who only listen, not from someone who tampers with the network.' : 'On its way to the phone, others on this Wi-Fi could read it.');
    wifi.hidden = !(n && glasses.way !== 'encrypted');                        // not known counts as open
    hint.hidden = Boolean(n) || shows === 'field'; take.hidden = shows === 'field'; field.hidden = shows !== 'field';
    care.hidden = !waits; main.hidden = !n && !waits && shows !== 'field';
    if (waits !== about) { about = waits; askedAt = performance.now(); }
    more.hidden = waiting.length < 2; write(more, 'After this one, {n} more to ask about.', { n: waiting.length - 1 });
    if (waits) { write(ask, waits.why === 'full' ? 'Seven are with you already. Remove one, and the new one takes its place.' : 'This looks like a password. Send it to the glasses?'); write(no, waits.why === 'full' ? 'Leave the new one out' : 'Keep it here'); yes.hidden = waits.why === 'full'; }
    place.classList.toggle('pair', !main.hidden);
    place.hidden = main.hidden && !daily && !used && note.hidden;
    if (unasked || (lost && !inside(place))) rest();
  }
  const got = (r) => { if (!Array.isArray(r?.cards)) throw new Error('no cards'); cards = r.cards; lang = r.lang ?? lang; glasses = r.glasses ?? {}; missed = 0;
    // "forget everything" and midnight take what waits here too; a free place is for the one that waits for it
    // (a CanUEven that was started again counts too); not what was pasted after that
    waiting = waiting.filter((one) => one.day === today() && one.wipes === r.wipes);
    if (failed?.()) noteIs();                                               // it was done, only the answer was late
    draw();
    if (waiting[0]?.why === 'full' && cards.length < MOST_CARDS) { const { text, from, sure } = waiting.shift(); add(text, from, sure); }
  };

  // ---- what is done ----
  /** One after the other: two quick pastes are two cards, in their order. */
  const inTurn = (work) => { const mine = line.then(work); line = mine.catch(() => {}); return mine; };
  function add(text, from, sure = false) {
    const here = () => cards.find((c) => c.text === tidy(text));
    return inTurn(async () => {
      let r;
      if (text.length > LONGEST * 20) r = { why: 'long' };                    // a whole sheet: not even sent
      else try { r = await answerTo('along-add', { text, lang: pageLanguage(), sure }); } catch { if (here()) r = { id: here().id, late: true }; else { noteIs('Not taken along: CanUEven did not answer. Try it again.'); failed = () => Boolean(here()); draw(); return; } }
      turn++;
      if (r.why === 'secret' || r.why === 'full') {
        if (waiting.some((one) => one.text === text)) return;                 // pasted twice: asked about once
        const first = !waiting.length;
        waiting.push({ why: r.why, text, from, sure, day: today(), wipes: r.wipes }); noteIs(); draw(); see(care);
        if (first) { goTo(no); tell(words.get(ask)[0]); }
        return;
      }
      if (r.why) { noteIs(r.why === 'long' ? 'That is too long. Up to 4,000 characters can be taken along. For more, use Send to glasses under My things.' : 'There is no text in that. Only text can be taken along.'); draw(); return; }
      const same = area.value === text, writes = document.activeElement === area && !(from === 'field' && same), had = inside(place) && !inside(care) && !writes;       // what is being written stays, and the keyboard with it
      noteIs();
      if (from === 'field' && same) { area.value = ''; shows = ''; }
      used = true; if (r.late) draw(); else got(r);
      const now = items.get(r.id);
      if (had) goTo(waiting.length ? no : title);
      if (now) see(now.el);
      tell('With you: {n}', { n: cards.length });
      look(soon);
    });
  }
  /** Has the question stood there long enough to be read? The second click of a double-click is no answer to the next one. */
  const ripe = () => waiting.length > 0 && performance.now() - askedAt >= settled;
  /** The question is answered: it goes at once, and the next one that waits stands there. */
  function send() { const { text, from } = waiting.shift(); draw(); rest(); add(text, from, true); }
  function keep() { const { from, why } = waiting.shift(); if (why === 'secret') noteIs('Not sent.'); draw(); if (waiting.length || from !== 'field') rest(); else goTo(shows === 'field' ? area : take); }
  function change(name, body, went, then = () => {}) {
    return inTurn(async () => {
      noteIs();
      try { const r = await answerTo(name, body); turn++; got(r); then(); look(soon); } catch { if (went()) then(); else { noteIs('Not changed: CanUEven did not answer. Try it again.'); failed = went; } }
    });
  }
  function remove(id) {
    const order = [...cards].reverse(), at = order.findIndex((c) => c.id === id), near = order[at + 1] ?? order[at - 1];
    change('along-remove', { id }, () => !cards.some((c) => c.id === id), () => {
      if (near && items.has(near.id)) goTo(items.get(near.id).off);
      tell(cards.length ? 'With you: {n}' : 'Nothing is with you any more.', { n: cards.length });
    });
  }
  function openField(on) { shows = on ? 'field' : ''; if (!on) area.value = ''; noteIs(); draw(); goTo(on ? area : take); }

  document.addEventListener('paste', (e) => {
    const at = document.activeElement;
    if (!home.getClientRects().length || e.defaultPrevented || e.target?.closest?.(FIELDS) || at?.closest?.(FIELDS) || document.querySelector('dialog[open]')) return;
    const text = e.clipboardData?.getData('text/plain') ?? '';
    e.preventDefault();
    if (text.trim()) add(text, 'paste'); else { noteIs('There is no text in that. Only text can be taken along.'); draw(); }
  });

  /** CanUEven has stopped, and the cards went with it. What still waited here goes too, and that is said. */
  function stopped() {
    if (!cards.length && !waiting.length) return;
    const lost = waiting.length > 0;
    cards = []; waiting = [];
    if (lost) noteIs('Not taken along: CanUEven did not answer. Try it again.');
    draw();
  }

  // ---- looking for news: said on the glasses, done in another window, midnight ----
  async function look(next = every) {
    clearTimeout(timer);
    if (next !== every) { timer = setTimeout(look, next); return; }
    if (asking || document.hidden) return;
    asking = true;
    const then = turn;
    try { const r = await answerTo('along'); if (then === turn) got(r); } catch { if (++missed >= 2) stopped(); }
    asking = false;
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(look, cards.length && glasses.there && !glasses.all ? soon : every);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else look(); });
  if (globalThis.MutationObserver) new MutationObserver(draw).observe(home, { attributes: true, attributeFilter: ['data-state'] });
  draw(); look();
}
