// Faults found by using the computer's screens (docs/lanes/faults/computer-later.md), and the list "What the assistant may use",
// on a page of stand-ins (fixtures/dom.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakePage } from './fixtures/dom.mjs';
import { mountConnect } from '../panel/connect.js';
import cards from '../panel/cards.js';
import names from '../panel/speech.js';
import { talks } from '../panel/stage.js';
import kept from '../panel/kept.js';
import papers from '../panel/papers.js';
import { makeLook } from '../panel/look.js';
import { mountMay } from '../panel/may.js';
import { CALENDARS, SERVICES } from '../connectors/catalog.mjs';

const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => { setImmediate(r); }); };
const later = (value) => new Promise((r) => { setImmediate(() => r(value)); });

/** One part of My things (or a screen) on a page of stand-ins. answers: what the computer says to each address. */
function part(t, mount, answers) {
  const was = { document: globalThis.document, window: globalThis.window, addEventListener: globalThis.addEventListener, navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator') };
  const page = fakePage(), box = page.createElement('div'), posts = [];
  globalThis.document = page; globalThis.window = { open: () => null }; globalThis.addEventListener = () => {};
  if (!was.navigator) Object.defineProperty(globalThis, 'navigator', { value: { languages: ['en-GB'] }, configurable: true });
  t.after(() => { Object.assign(globalThis, { document: was.document, window: was.window, addEventListener: was.addEventListener }); if (!was.navigator) delete globalThis.navigator; });
  const say = async (name, body) => { const a = answers[name.split('?')[0]] ?? {}, r = typeof a === 'function' ? await a(body) : a; if (r instanceof Error) throw r; return JSON.parse(JSON.stringify(r)); };
  let load = () => {};
  mount(box, { get: say, post: (name, body) => { posts.push([name, body]); return say(name, body); }, say() {}, count() {}, call() {}, shown: (fn) => { load = fn; } });
  const button = (words, inside = box) => inside.querySelectorAll('button').find((b) => b.textContent.trim() === words && page.seen(b, box));
  const said = () => box.querySelectorAll('p').concat(box.querySelectorAll('span'), box.querySelectorAll('b')).filter((e) => page.seen(e, box)).map((e) => e.textContent).join(' | ');
  return { page, box, posts, button, said, load: () => load() };
}

/** Details that are closed hide their buttons: open them all, as the person has. */
const openAll = (box) => { for (const d of box.querySelectorAll('details')) d.open = true; };

test('computer-1: the two ticks under "Who sees it" show what is saved, also after the screen is drawn again', async (t) => {
  const all = { list: [{ id: 'mine', name: 'My calendar', kind: 'calendar', service: '', state: 'ready', where: '' }], calendars: CALENDARS, services: SERVICES, todos: [], encryptedOnly: false, cloudOk: '', cloud: 'OpenAI', workIq: false };
  const s = part(t, (box, page) => { const open = mountConnect(box, { ...page, tryIt() {} }); open(); }, { connect: all, 'connect-set': {}, 'connect-tools': { tools: [] }, 'connect-rename': {} });
  await settle();
  const encrypted = () => s.box.querySelector('#connect-encrypted'), cloud = () => s.box.querySelector('#connect-cloud');
  for (const [tick, on] of [[encrypted, true], [cloud, true], [cloud, false]]) {
    tick().checked = on; tick().say('change'); await settle();
    openAll(s.box); s.button('Change', s.box.querySelector('[data-id=mine]')).press(); await settle();          // draws the screen again, without loading
    assert.equal(tick().checked, on, `after ${on}`);
    s.button('Close', s.box.querySelector('[data-id=mine]')).press(); await settle();
    assert.equal(tick().checked, on);
  }
});

const SETS = { today: '2026-12-22', sets: [{ id: 's1', title: 'Spanish', due: 1, cards: [{ front: 'gato', back: 'cat', due: '2026-12-22' }] }] };
test('computer-3: a double click on Delete at a set of cards deletes nothing; a press that is meant does', async (t) => {
  const s = part(t, cards.mount, { cards: SETS, 'cards-delete': SETS }); s.load(); await settle(); openAll(s.box);
  const set = () => s.box.querySelector('details');
  s.button('Delete', set()).press({ detail: 1 }); await settle();
  const yes = () => set().querySelectorAll('button').find((b) => /^(Delete|Really delete\?)$/.test(b.textContent.trim()) && s.page.seen(b, s.box));
  yes().press({ detail: 2 }); await settle(); assert.deepEqual(s.posts, []);
  yes().press({ detail: 1 }); await settle(); assert.deepEqual(s.posts, [['cards-delete', { id: 's1' }]]);
});

test('computer-3: a double click on "Remove all" at Names removes nothing', async (t) => {
  const words = { words: [{ word: 'Siobhan', says: [] }, { word: 'Aoife', says: [] }] }, s = part(t, names.mount, { words });
  s.load(); await settle();
  const all = () => s.box.querySelectorAll('button').find((b) => /remove all|delete all/i.test(b.textContent) && s.page.seen(b, s.box));
  all().press({ detail: 1 }); all().press({ detail: 2 }); await settle();
  assert.equal(s.posts.length, 0);
  all().press({ detail: 1 }); await settle(); assert.deepEqual(s.posts, [['words', { removeAll: true }]]);
});

test('computer-5: a double click on Save keeps a talk once', async (t) => {
  const s = part(t, talks.mount, { 'stage-talks': { talks: [] }, 'stage-save': () => later({ title: 'Costs' }) }); s.load(); await settle(); openAll(s.box);
  s.button('Write a talk')?.press(); s.box.querySelector('input').value = 'Costs'; s.box.querySelector('textarea').value = 'one';
  const save = s.button('Save'); save.press(); save.press(); await settle();
  assert.equal(s.posts.filter(([name]) => name === 'stage-save').length, 1);
  s.button('Write a talk')?.press(); s.box.querySelector('textarea').value = 'two'; s.button('Save').press(); await settle();
  assert.equal(s.posts.filter(([name]) => name === 'stage-save').length, 2, 'the next one is saved as usual');
});

test('computer-8: a thing that was deleted elsewhere while it was being changed leaves the new words, and the list is fresh again', async (t) => {
  let items = [{ id: 'k1', text: 'one', at: 1, kind: 'thing' }];
  const s = part(t, kept.mount, { kept: () => ({ on: true, encryptedOnly: false, file: 'kept.json', items }), 'kept-save': () => { items = []; return new Error('That one is not there any more.'); } });
  s.load(); await settle(); openAll(s.box);
  s.button('Change').press(); await settle();
  const field = s.box.querySelector('[data-name=field]'); field.value = 'new words'; field.say('input');
  s.button('Save', s.box.querySelector('#kept-list')).press(); await settle();
  assert.equal(s.box.querySelector('#kept-new').value, 'new words'); assert.match(s.said(), /not there any more/);
  items = [{ id: 'k2', text: 'kept later by the glasses', at: 2, kind: 'thing' }]; s.load(); await settle();
  assert.match(s.said() + s.box.querySelector('#kept-list').textContent, /kept later by the glasses/);
});

test('computer-10: a name being typed at a paper stays, with the keyboard, when the list is drawn again', async (t) => {
  const two = { papers: [{ id: 'a', name: 'A', kind: 'text', chars: 10, added: 1 }, { id: 'b', name: 'B', kind: 'text', chars: 10, added: 1 }], plain: false, most: 1000 };
  const s = part(t, papers.mount, { papers: two }); s.load(); await settle(); openAll(s.box);
  s.box.querySelectorAll('button').find((b) => b.attrs['aria-label'] === 'Rename: B').press(); await settle();
  const field = () => s.box.querySelectorAll('input').find((i) => i.attrs['aria-label'] === 'New name: B');
  field().value = 'My long new name'; field().say('input'); field().focus();
  s.load(); await settle(); await new Promise((r) => { setTimeout(r, 5); }); // as when a file that was being added is finished
  assert.equal(field().value, 'My long new name'); assert.equal(s.page.activeElement, field());
});

test('computer-4: the computer\'s own page never says the glasses have shown what was sent to them', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const was = { document: globalThis.document, MutationObserver: globalThis.MutationObserver };
  t.after(() => Object.assign(globalThis, was));
  globalThis.document = { body: {}, activeElement: null }; globalThis.MutationObserver = class { observe() {} };
  const els = {}, $ = (id) => (els[id] ??= { textContent: '', hidden: false, attrs: {}, parentElement: { classList: { add() {}, remove() {} } }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, contains: () => false, focus() {} });
  const posted = [];
  makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say() {}, busy: () => false, tryIt() {}, build() {},
    call: async (name) => (name.startsWith('do/stage-wait') ? { id: 'x1', tool: { do: 'text', title: 'Text', text: 'the sent words', lang: 'en' } } : {}), post: async (name) => { posted.push(name); return {}; } });
  for (let i = 0; i < 8; i++) { t.mock.timers.tick(1000); await settle(); }
  assert.match($('lens').textContent, /the sent words/, 'the text is still shown on Try it');
  assert.deepEqual(posted.filter((n) => n === 'do/stage-got'), []);
});

test('computer-6: CanUEven closed while it answers is said as such, not as "network error"', async () => {
  const js = fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8'), from = js.indexOf('async function ask(text, onEvent)'), stopped = js.match(/^const STOPPED = .*$/m)?.[0] ?? '';
  const code = js.slice(from, js.indexOf('\n}\n', from) + 2);
  const reader = { read: async () => { throw new TypeError('network error'); } };
  const ask = new Function('fetch', 'look', 'TextDecoder', `${stopped}\nreturn ${code}`)(async () => ({ headers: { get: () => 'application/x-ndjson' }, body: { getReader: () => reader } }), null, TextDecoder);
  await assert.rejects(ask('why', () => {}), /CanUEven has stopped/);
});

test('What the assistant may use: there only when the computer has the list, one switch a row, and each counts at once', async (t) => {
  let list = null;
  const rows = [{ id: 'app:promises', kind: 'app', name: 'Promises', zh: '承诺', on: true }, { id: 'kept', kind: 'own', name: 'Notes', zh: '记事', on: true }];
  const s = part(t, () => {}, {}), page = s.page, line = page.createElement('details'), how = page.createElement('span'), box = page.createElement('div'), posts = [];
  how.className = 'how'; line.append(how, box); line.hidden = true;
  const open = mountMay({ line, box, say() {}, get: async () => { if (!list) throw new Error('not found'); return list; }, post: async (name, body) => { posts.push([name, body]); if (body.id) list = { ...list, rows: list.rows.map((r) => (r.id === body.id ? { ...r, on: body.on } : r)) }; else list = { ...list, cloudApps: body.cloudApps }; return list; } });
  await open(); assert.equal(line.hidden, true, 'no list on this computer: no line');
  list = { damaged: false, cloud: 'Claude', cloudApps: false, rows }; await open();
  const ticks = () => box.querySelectorAll('input');
  assert.equal(line.hidden, false); assert.equal(how.textContent, 'All on'); assert.deepEqual(ticks().map((i) => i.checked), [true, true, false], 'all on, and the cloud is not told anything yet');
  ticks()[0].checked = false; ticks()[0].say('change'); await settle();
  assert.deepEqual(posts, [['assistant-may', { id: 'app:promises', on: false }]]); assert.equal(how.textContent, '1 off'); assert.equal(ticks()[0].checked, false);
  ticks()[2].checked = true; ticks()[2].say('change'); await settle(); assert.deepEqual(posts.at(-1), ['assistant-may', { cloudApps: true }]); assert.equal(ticks()[2].checked, true);
  list = { ...list, damaged: true }; await open(); assert.equal(ticks().length, 2, 'while the file is damaged the computer refuses the cloud box, so it is not offered');
});
