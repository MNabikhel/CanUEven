// "Take it along" on Home (panel/along.js) on a page with stand-ins for the browser, and with the computer's own side
// (features/along.mjs) behind it. How it looks, the painted pictures and a real clipboard are tried in a browser by hand.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import along from '../features/along.mjs';
import stage from '../features/stage.mjs';
import { mountAlong, ZH } from '../panel/along.js';
import { traditional } from '../glasses/traditional.js';
import { fakePage } from './fixtures/dom.mjs';

const source = fs.readFileSync(new URL('../panel/along.js', import.meta.url), 'utf8');
const NAMES = ['document', 'navigator', 'localStorage', 'addEventListener'];
let before, doc, home, h1, other, place, asked, up, said, lang, events, shown;
const wait = (ms = 0) => new Promise((r) => { setTimeout(r, ms); });
const until = async (what, ok) => { for (let i = 0; i < 400; i++) { if (ok()) return; await wait(5); } assert.fail(`not reached: ${what}\n${place.textContent}`); };
const post = async (name, body) => { asked.push([name, body]); await wait(); if (!up) throw new Error('stopped'); return along.pc[`POST ${name}`]({}, { body: body ?? {} }); };
const visible = (e) => doc.seen(e, home), all = (tag) => place.querySelectorAll(tag).filter(visible);
const button = (name, at = 0) => { const b = all('button').filter((x) => x.textContent === name)[at]; assert.ok(b, `no button "${name}" in: ${place.textContent}`); return b; };
const cards = () => all('li').length, shows = (text) => [...all('p'), ...all('h2'), ...all('span'), ...all('label')].some((e) => e.textContent === text);
/** Ctrl+V on the page: what the browser hands over with the paste, and whether the page kept it for itself. */
function paste(text, target = doc.activeElement ?? doc.body) {
  let taken = false;
  for (const run of events.paste) run({ target, get defaultPrevented() { return taken; }, preventDefault() { taken = true; }, clipboardData: { getData: (type) => (type === 'text/plain' ? text : '') } });
  return taken;
}
beforeEach(() => {
  along.forget('everything');
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  asked = []; up = true; said = []; lang = 'en'; events = { paste: [] }; shown = true;
  doc = fakePage(); doc.hidden = false; doc.addEventListener = (name, fn) => { (events[name] ??= []).push(fn); }; doc.querySelector = () => null;
  const make = doc.createElement;
  doc.createElement = (tag) => {
    const el = make(tag);
    el.insertBefore = (one, next) => { one.remove(); one.parentElement = el; el.childNodes.splice(next ? el.childNodes.indexOf(next) : el.childNodes.length, 0, one); };
    const closest = el.closest; el.closest = (what) => what.split(',').map((one) => closest.call(el, one.trim())).find(Boolean) ?? null;
    Object.defineProperty(el, 'nextSibling', { get() { return this.parentElement?.childNodes[this.parentElement.childNodes.indexOf(this) + 1] ?? null; } });
    return el;
  };
  doc.body = doc.createElement('body'); home = doc.createElement('section'); h1 = doc.createElement('h1'); other = doc.createElement('input'); place = doc.createElement('div'); place.hidden = true;
  home.getClientRects = () => (shown ? [1] : []); home.dataset.state = 'daily'; home.append(h1, place, other); doc.body.append(home);
  const set = (name, value) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  const never = new Proxy({}, { get(_, name) { throw new Error(`the clipboard was looked at: ${String(name)}`); } });
  set('document', doc); set('navigator', { platform: 'Win32', languages: ['en-US'], clipboard: never });
  set('localStorage', { getItem: () => lang, setItem: () => assert.fail('something was put into storage') }); set('addEventListener', (name, fn) => { events[name] = fn; });
});
afterEach(async () => {
  doc.hidden = true; await wait(40);                                         // a hidden page stops looking
  for (const [name, was] of before) if (was) Object.defineProperty(globalThis, name, was); else delete globalThis[name];
});
const open = (more = {}) => mountAlong(place, { post, say: (text) => { if (text) said.push(text); }, every: 15, soon: 5, patience: 300, settled: 0, ...more });

test('a paste on Home is a card; a paste into a field, on another screen or over a question is left alone', async () => {
  open(); assert.equal(visible(button('Take something along')), true); assert.equal(shows('Copy a code, an address or some figures, then press Ctrl+V here. It stands on your glasses at once.'), true);
  assert.equal(paste('Room C1.22, door code 0358'), true); await until('one card', () => cards() === 1);
  assert.equal(shows('With you: 1'), true); assert.equal(doc.activeElement, null, 'the keyboard stays where it was');
  assert.deepEqual(asked.find(([name]) => name === 'along-add')[1], { text: 'Room C1.22, door code 0358', lang: 'en', sure: false });
  const n = asked.filter(([name]) => name === 'along-add').length;
  other.focus(); assert.equal(paste('sk-made-up-key'), false); other.parentElement && (doc.activeElement = null);
  assert.equal(paste('x', other), false); shown = false; assert.equal(paste('x'), false); shown = true;
  doc.querySelector = () => ({}); assert.equal(paste('x'), false); doc.querySelector = () => null;
  await wait(30); assert.equal(asked.filter(([name]) => name === 'along-add').length, n); assert.equal(cards(), 1);
  assert.equal(paste(''), true); await until('what a picture gets', () => shows('There is no text in that. Only text can be taken along.')); assert.equal(cards(), 1);
  assert.doesNotMatch(source, /clipboard\s*\.\s*read|localStorage|sessionStorage|console\.|location|document\.title|innerHTML/, 'read only what a paste hands over, and keep none of it');
  assert.equal(place.attrs.translate, 'no');
});

test('two quick pastes are two cards, in their order; Remove, text, and done with these', async () => {
  open(); paste('Locker 1'); paste('Locker 2'); await until('two', () => cards() === 2);
  assert.deepEqual((await along.pc['POST along']()).cards.map((c) => c.text), ['Locker 1', 'Locker 2']);
  const pictures = () => all('canvas').map((c) => c.attrs['aria-label']); assert.match(pictures()[0], /^What the glasses show: With you {3}2\/2, Locker, 2$/); assert.match(pictures()[1], /1\/2, Locker, 1$/);
  button('Show as text instead').press(); await until('as text', () => all('button').some((b) => b.textContent === 'Show as a picture again')); assert.match(pictures()[0], /Locker 2$/);
  button('Show as a picture again').press(); await until('a picture', () => all('button').filter((b) => b.textContent === 'Show as text instead').length === 2);
  button('Remove').focus(); button('Remove').press(); await until('one', () => cards() === 1); assert.equal(doc.activeElement, button('Remove'), 'the keyboard goes to the next card');
  button('Remove').press(); await until('none', () => cards() === 0); assert.equal(doc.activeElement, button('Take something along'));
  paste('Example Works Ltd\n12 Garden Road'); await until('an address', () => cards() === 1); assert.equal(all('button').some((b) => b.textContent === 'Show as text instead'), false, 'it is one already');
  button('Done with these').press(); await until('none', () => cards() === 0); assert.equal(doc.activeElement, button('Take something along'));
  for (const line of said) assert.doesNotMatch(line, /Locker|Garden/, 'the words are not read out');
});

test('what looks like a password asks first, with "Keep it here" under the hand', async () => {
  open(); paste('Tr0ub4dor&3x'); await until('the question', () => shows('This looks like a password. Send it to the glasses?'));
  assert.equal(doc.activeElement, button('Keep it here')); assert.equal((await along.pc['POST along']()).cards.length, 0);
  button('Keep it here').press(); assert.equal(shows('Not sent.'), true); assert.equal(cards(), 0);
  paste('Tr0ub4dor&3x'); await until('the question', () => all('button').some((b) => b.textContent === 'Send it')); button('Send it').press(); await until('sent', () => cards() === 1);
});

test('the eighth waits until one is taken away, and too much is said to be too much', async () => {
  open(); for (let i = 1; i <= 7; i++) paste(`Locker ${i}`); await until('seven', () => cards() === 7);
  paste('Locker 8'); await until('the question', () => shows('Seven are with you already. Remove one, and the new one takes its place.')); assert.equal(doc.activeElement, button('Leave the new one out')); assert.equal(cards(), 7);
  button('Remove', 6).press(); await until('its place', () => all('canvas')[0].attrs['aria-label'].endsWith(', 8')); assert.equal(cards(), 7);
  paste('Locker 9'); await until('the question', () => all('button').some((b) => b.textContent === 'Leave the new one out')); button('Leave the new one out').press(); assert.equal(cards(), 7);
  assert.deepEqual((await along.pc['POST along']()).cards.map((c) => c.text.slice(-1)), ['2', '3', '4', '5', '6', '7', '8']);
  paste('x'.repeat(4001)); await until('too long', () => place.textContent.includes('Up to 4,000 characters')); assert.equal(cards(), 7);
});

test('the field: nothing goes before the button, Esc closes only an empty one', async () => {
  open(); button('Take something along').press(); const area = all('textarea')[0]; assert.equal(doc.activeElement, area);
  assert.equal(paste('B2.14'), false, 'the browser puts it into the field'); area.value = 'B2.14';
  const field = area.closest('div').parentElement; field.say('keydown', { key: 'Escape', stopPropagation() {} }); assert.equal(visible(area), true); assert.equal(cards(), 0);
  button('Take it along').press(); await until('one', () => cards() === 1); assert.equal(visible(area), false); assert.equal(area.value, ''); assert.equal(shows('With you: 1'), true); assert.equal(doc.activeElement.textContent, 'With you: 1');
  button('Take something along').press(); field.say('keydown', { key: 'Escape', stopPropagation() {} }); assert.equal(visible(area), false); assert.equal(doc.activeElement, button('Take something along'));
});

test('it says where the cards are, and who could read them on their way: what is true for the connection that is used', async () => {
  open(); paste('B2.14'); await until('one', () => cards() === 1);
  const wifi = 'On its way to the phone, others on this Wi-Fi could read it.'; assert.equal(shows('Waiting for your glasses. Open CanUEven there.'), true); assert.equal(shows('Kept in memory only, until midnight or until CanUEven closes.'), true); assert.equal(shows(wifi), true, 'not known counts as open');
  const listens = 'On its way to the phone, it is hidden from people who only listen, not from someone who tampers with the network.', ask = (query, encrypted, sealed = false) => stage.phone['GET stage-wait']({ encrypted, sealed }, { query: new URLSearchParams(query) }), { along: set } = await ask('on=1', true);
ask(`along=${set.mark}&on=1`, true); await until('there and encrypted', () => shows('Your glasses have it.') && !shows(wifi));
  ask(`along=${set.mark}&on=1`, false, true); await until('the same Wi-Fi, with the code of today', () => shows(listens) && !shows(wifi));
  lang = 'zh'; events['page-language'](); assert.equal(shows('传到手机的途中，只是监听的人看不到内容，但篡改网络的人仍然可以。'), true); lang = 'en'; events['page-language']();
  ask(`along=${set.mark}`, false); await until('another page, over the open Wi-Fi', () => shows(wifi));
});

test('done on the glasses, stopped, another language, and Home before everything works', async () => {
  open(); paste('B2.14'); await until('one', () => cards() === 1);
  lang = 'zh'; events['page-language'](); assert.equal(shows('随身带着：1'), true); assert.equal(place.lang, 'zh-Hans'); assert.match(all('canvas')[0].attrs['aria-label'], /^眼镜上显示的内容/);
  along.forget('everything'); await until('gone here too', () => cards() === 0);
  lang = 'en'; events['page-language'](); up = false; paste('B2.15'); await until('said', () => shows('Not taken along: CanUEven did not answer. Try it again.')); assert.equal(cards(), 0); up = true;
  paste('B2.15'); await until('one', () => cards() === 1); up = false; await until('a stopped CanUEven holds nothing', () => cards() === 0); up = true;
  const second = doc.createElement('div'); second.hidden = true; home.append(second); home.dataset.state = 'fault'; mountAlong(second, { post, every: 15 }); assert.equal(second.hidden, true, 'nothing is offered while Home has something else to say');
  const texts = [...source.matchAll(/(?:tell|noteIs|button\('[^']*', ?|write\([^']*|t\()\(?'((?:[^'\\]|\\.)+)'/g)].map((m) => m[1]).filter((s) => /^[A-Z]/.test(s)); assert.ok(texts.length > 12);
  for (const text of texts) assert.ok(ZH[text], `no Chinese for: ${text}`);
});

test('what waits for an answer is not lost: another paste, "Done with these", a slow answer', async () => {
  open(); const question = 'This looks like a password. Send it to the glasses?', full = 'Seven are with you already. Remove one, and the new one takes its place.', held = async () => (await along.pc['POST along']()).cards.map((c) => c.text);
  paste('Tr0ub4dor&3x'); paste('Room B2.14'); paste('c0rrect&H0rse'); await until('one card', () => cards() === 1); assert.equal(shows(question), true, 'the question still stands there');
  await wait(20); button('Send it').press(); assert.equal(shows(question), true, 'the next one is asked about'); button('Keep it here').press(); await until('sent', () => cards() === 2); assert.deepEqual(await held(), ['Room B2.14', 'Tr0ub4dor&3x']); assert.equal(shows(question), false);
  for (let i = 3; i <= 9; i++) paste(`Locker ${i}`); await until('seven', () => cards() === 7 && shows(full)); await wait(30); button('Remove', 6).press(); await until('the eighth', () => all('canvas')[0].attrs['aria-label'].endsWith(', 8')); assert.equal(shows(full), true, 'the ninth waits');
  button('Done with these').press(); await until('the ninth', () => cards() === 1); assert.deepEqual(await held(), ['Locker 9']); assert.equal(shows(full), false);
  paste('Tr0ub4dor&3x'); await until('the question', () => shows(question)); along.forget('everything'); await until('gone too', () => !shows(question) && cards() === 0);
});

test('no answer at all is said after a while, a whole sheet is not even sent, and the keyboard is never lost', async () => {
  const never = async (name, body) => (name === 'along-add' && body.text === 'stuck' ? new Promise(() => {}) : post(name, body)); mountAlong(place, { post: never, say: (x) => x && said.push(x), every: 15, soon: 5, patience: 60, settled: 0 });
  paste('stuck'); paste('B2.14'); await until('the next one goes on', () => cards() === 1); assert.ok(said.some((x) => x.startsWith('Not taken along')) || (await wait(120), said.some((x) => x.startsWith('Not taken along'))));
  const n = asked.filter(([name]) => name === 'along-add').length; paste('x'.repeat(3_000_000)); await until('too long', () => place.textContent.includes('Up to 4,000 characters')); assert.equal(asked.filter(([name]) => name === 'along-add').length, n);
  button('Take something along').press(); button('Done with these').focus(); button('Done with these').press(); await until('none', () => cards() === 0); assert.equal(doc.activeElement, all('textarea')[0]);
});

const QUESTION = 'This looks like a password. Send it to the glasses?', FAILED = 'Not taken along: CanUEven did not answer. Try it again.', held = async () => (await along.pc['POST along']()).cards.map((c) => c.text);
test('a double-click answers one question, and a text pasted twice is asked about once', async () => {
  open({ settled: 60 }); paste('Tr0ub4dor&3x'); paste('c0rrect&H0rse'); await until('two wait', () => shows('After this one, 1 more to ask about.')); await wait(70);
  button('Send it').press(); button('Send it').press(); await until('the first one', () => cards() === 1); await wait(30); assert.deepEqual(await held(), ['Tr0ub4dor&3x']); assert.equal(shows(QUESTION), true);
  await wait(70); button('Keep it here').press(); assert.equal(shows(QUESTION), false);
  paste('Hunter2!x'); paste('Hunter2!x'); await until('the question', () => shows(QUESTION)); await wait(80); button('Keep it here').press(); assert.equal(shows(QUESTION), false, 'asked about once'); assert.deepEqual(await held(), ['Tr0ub4dor&3x']);
});

test('nothing that waited goes to the glasses after CanUEven was closed and started again', async () => {
  open(); for (let i = 1; i <= 8; i++) paste(`Locker ${i}`); await until('the eighth waits', () => cards() === 7 && all('button').some((b) => b.textContent === 'Leave the new one out'));
  up = false; await until('stopped', () => cards() === 0); assert.equal(all('button').some((b) => b.textContent === 'Leave the new one out'), false); assert.equal(shows(FAILED), true);
  along.forget('everything'); up = true; await wait(80); assert.deepEqual(await held(), []); assert.equal(cards(), 0);
  // forgotten first, pasted then: that one still gets its question
  paste('B2.14'); await until('one', () => cards() === 1); along.forget('everything'); paste('Tr0ub4dor&3x'); await until('the question', () => shows(QUESTION)); await wait(60); assert.equal(shows(QUESTION), true); assert.equal(doc.activeElement, button('Keep it here'));
  along.forget('everything'); await until('gone', () => !shows(QUESTION)); assert.equal(visible(doc.activeElement), true, 'the keyboard is on something that can be seen');
});

test('what is being written in the field stays, and the keyboard with it', async () => {
  open(); for (let i = 1; i <= 7; i++) paste(`Locker ${i}`); await until('seven', () => cards() === 7);
  button('Take something along').press(); const area = all('textarea')[0]; area.value = 'Locker 8'; button('Take it along').press(); await until('it waits', () => all('button').some((b) => b.textContent === 'Leave the new one out'));
  area.focus(); area.value = 'My next text, still being wri'; await along.pc['POST along-remove']({}, { body: { id: (await along.pc['POST along']()).cards[0].id } }); await until('the eighth is in', () => all('canvas')[0].attrs['aria-label'].endsWith(', 8'));
  assert.equal(area.value, 'My next text, still being wri'); assert.equal(visible(area), true); assert.equal(doc.activeElement, area);
});

test('an answer that comes too late: "Not taken along" does not stay beside the card', async () => {
  let slow = true; const late = async (name, body) => { const r = await post(name, body); if (slow && name !== 'along') await wait(120); return r; };
  open({ post: late, patience: 60 }); paste('Room A1'); await until('the card', () => cards() === 1); await wait(150); assert.equal(shows(FAILED), false); assert.equal(cards(), 1);
  button('Done with these').press(); await until('none', () => cards() === 0); await wait(100); assert.equal(all('p').some((e) => e.textContent.startsWith('Not changed')), false); slow = false;
});

test('a line that is ticked in the text is ticked in the picture here', async () => {
  open(); paste('- [ ] Milk\n- [x] Eggs'); await until('a list', () => cards() === 1); assert.match(all('canvas')[0].attrs['aria-label'], /√ Eggs/);
});

test('a question comes into view as a whole, and a refusal is seen, also on a page that is scrolled down', async () => {
  const seen = [], make = doc.createElement; doc.createElement = (tag) => { const el = make(tag); el.scrollIntoView = () => { seen.push(el); }; return el; };
  open(); paste('Tr0ub4dor&3x'); await until('the question', () => shows(QUESTION)); const box = all('div').find((d) => d.className === 'care'); assert.equal(seen.at(-1), box, 'the question, not only its buttons'); assert.match(box.style.scrollMarginBottom, /\d/);
  seen.length = 0; paste('Tr0ub4dor&3x2'); await until('another one', () => shows('After this one, 1 more to ask about.')); assert.ok(seen.includes(box)); await wait(5); button('Keep it here').press(); button('Keep it here').press();
  for (const [text, says] of [['x'.repeat(4001), 'That is too long.'], ['', 'There is no text in that.']]) { seen.length = 0; paste(text); await until(says, () => place.textContent.includes(says)); await wait(5); assert.ok(seen.at(-1)?.textContent.startsWith(says), says); }
});

test('traditional Chinese keeps its meaning', () => {
  const all = Object.values(ZH).map(traditional).join(' '); assert.doesNotMatch(all, /網址|补|这|后|发|带|码/); assert.match(all, /住址/);
});

test('how it stands on the page: air between the field and the cards, and answers that look like buttons on the notice', () => {
  assert.match(source, /field: \{ marginBottom: '24px'/);
  const css = fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8'), ground = (rule) => css.match(new RegExp(`\\n {2}${rule.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{[^}]*background: ([^;]+);`))?.[1];
  assert.equal(ground('.care'), 'var(--fill)'); assert.equal(ground('.care .btn:not(.next)'), 'var(--paper)');
});

test('the faintest line of a card can be read on the phone\'s page, and each step of light is brighter than the one below', async () => {
  const { paintOn } = await import('../glasses/phone.js'), { paint } = await import('../glasses/paint.js'), was = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ color: '#4df08c' });
  const lit = [], c = new Proxy({ canvas: { width: 576 }, measureText: () => ({ width: 10 }), fillText: (text) => lit.push([text, Number(c.fillStyle.match(/^rgb\((\d+),/)?.[1])]) }, { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const shapes = [0, 1, 2, 4, 6, 8, 11, 15].map((light) => ({ text: `L${light}`, at: [10, 40], size: 20, light }));
  try {
    assert.equal(paintOn({ width: 0, height: 0, getContext: () => c }, { shapes }), true);
    const on = Object.fromEntries(lit.splice(0)), steps = shapes.map((s) => on[s.text]);
    assert.equal(steps[0], 0, 'off stays off'); assert.equal(steps.at(-1), 255); assert.ok(steps.every((v, i) => !i || v > steps[i - 1] + 15), `${steps}`);
    const part = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), bright = [[0.2126, 0x4d], [0.7152, 0xf0], [0.0722, 0x8c]].reduce((n, [k, v]) => n + k * part((v * on.L4) / 255), 0);
    assert.ok((bright + 0.05) / 0.05 >= 4.45, `contrast ${((bright + 0.05) / 0.05).toFixed(2)}`);
    paint(c, shapes); assert.deepEqual(lit.map(([, v]) => v), [0, 17, 34, 68, 102, 136, 187, 255], 'the glasses and the computer get the light as it was');
  } finally { if (was) globalThis.getComputedStyle = was; else delete globalThis.getComputedStyle; }
});
