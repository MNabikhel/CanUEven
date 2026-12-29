// Faults found by using the computer's screens, and the list "What the assistant may use",
// on a page of stand-ins (fixtures/dom.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakePage } from './fixtures/dom.mjs';
import { mountConnect } from '../panel/connect.js';
import cards from '../panel/cards.js';
import names from '../panel/speech.js';
import { talks, send } from '../panel/stage.js';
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
  all().press({ detail: 1 }); await settle(); assert.deepEqual(s.posts, [['words', { removeAll: true, words: ['Siobhan', 'Aoife'] }]]);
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
  const open = mountMay({ line, box, say() {}, get: async () => { if (!list) throw new Error('not found'); return list; }, post: async (name, body) => { posts.push([name, body]); if (body.id) list = { ...list, rows: list.rows.map((r) => (r.id === body.id ? { ...r, on: body.on } : r)) }; return list; } });
  await open(); assert.equal(line.hidden, true, 'no list on this computer: no line');
  list = { damaged: false, rows }; await open();
  const ticks = () => box.querySelectorAll('input');
  assert.equal(line.hidden, false); assert.equal(how.textContent, 'All on'); assert.deepEqual(ticks().map((i) => i.checked), [true, true], 'all on, and no tick for a cloud service');
  ticks()[0].checked = false; ticks()[0].say('change'); await settle();
  assert.deepEqual(posts, [['assistant-may', { id: 'app:promises', on: false }]]); assert.equal(how.textContent, '1 off'); assert.equal(ticks()[0].checked, false);
});

// ---- the keyboard, and what a screen reader hears ----
const code = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
/** One piece of a file, from where it begins to the first end after that. */
const piece = (file, from, end) => { const s = code(file), at = s.indexOf(from); assert.ok(at >= 0, from); return s.slice(at, s.indexOf(end, at) + end.length); };
/** Runs it with these names. */
const runs = (source, names) => new Function(...Object.keys(names), source)(...Object.values(names));
/** A page of stand-ins whose parts are found by their id; inside: which part stands in which. */
function screenOf(inside = {}) {
  const page = fakePage(), els = {}, $ = (id) => (els[id] ??= Object.assign(page.createElement('div'), { id }));
  for (const [box, ids] of Object.entries(inside)) $(box).append(...ids.map($));
  return { page, $ };
}

test('Home, "More choices in Settings": the keyboard goes to the choice of service, and nothing fails', async () => {
  const { page, $ } = screenOf(), checked = page.createElement('input'), radios = [0, 1, 2].map(() => page.createElement('input'));
  runs(piece('panel.js', "$('use-cloud').onclick = async () => {", '\n};'), { $, go() {}, loadSettings: async () => {}, SERVICES: { anthropic: {} }, chosen: () => 'anthropic',
    form: { elements: { provider: radios } }, document: { querySelector: () => checked }, drawProviderPart() {}, drawLm() {}, changed() {} });
  await $('use-cloud').onclick(); assert.equal(page.activeElement, checked);
});

test('the frame of a display that draws shows the keyboard, which its words, one point large, cannot', () => {
  assert.match(code('panel.html'), /\.lens\.drawn:has\(#lens:focus-visible\) \{ outline: 2px solid var\(--ink\); outline-offset: 4px; \}/);
});

test('an app that stops waiting for words leaves the keyboard on Tap, not on nothing', async () => {
  const { page, $ } = screenOf({ field: ['q', 'ask'] });
  $('app-display').prepend = () => {};
  let words;
  const play = runs(`${piece('panel.js', 'function playOnScreen(app, lang, left) {', '\n}')}\nreturn playOnScreen;`, { $, document: page, lookFile: async () => ({ play: (a, b, c, fn) => { words = fn; } }) });
  play({}, 'en'); await settle(); words(true); assert.equal(page.activeElement, $('q'));
  words(false); assert.equal(page.activeElement, $('t-tap'));
  const other = page.createElement('button'); other.focus(); words(false); assert.equal(page.activeElement, other, 'elsewhere, the keyboard stays');
});

/** The form of Settings, with the keyboard on Save. answer: what the computer says to it. */
function saving(answer, missing = []) {
  const { page, $ } = screenOf({ settings: ['save-bar'], 'save-bar': ['undo', 'save'] }), title = page.createElement('h1');
  $('settings').querySelector = () => title;
  let submit; const state = { dirty: true };
  const source = piece('panel.js', "form.addEventListener('submit'", '\n});').replace(/\bdirty\b/g, 'state.dirty');
  runs(source, { $, state, document: page, form: { addEventListener: (type, fn) => { submit = fn; } }, lacking: () => missing, filledIn: () => ({ provider: 'local' }), SERVICES: {}, edits: 1, note() {},
    settings: {}, post: async () => answer(), windowSaved: '', drawSettings() { state.dirty = false; $('undo').hidden = $('save').hidden = true; }, drawUnsaved() {}, drawWindow() {}, drawLines() {}, asSaved: '', waysKey: '',
    refreshHealth() {}, refreshPc() {}, refreshLm() {}, showOtherSave: async () => {}, setTimeout() {} });
  $('save').focus();
  return { page, $, title, send: () => submit({ preventDefault() {} }) };
}
test('Settings, Save: the title has the keyboard when the buttons are gone, and Save has it back when saving failed', async () => {
  const good = saving(() => ({})); await good.send(); assert.equal(good.page.activeElement, good.title);
  const bad = saving(() => { throw new Error('No.'); }); await bad.send(); assert.equal(bad.page.activeElement, bad.$('save'));
});

test('Settings: why Save does nothing is heard, at the button and when it is pressed (everybody 10)', async () => {
  assert.match(fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8'), /id="save" aria-describedby="unsaved"/);
  const s = saving(() => ({}), ['api-key']); s.$('unsaved').textContent = 'To save, add your key.';
  await s.send(); assert.equal(s.page.activeElement, s.$('api-key')); assert.equal(s.$('say').textContent, 'To save, add your key.');
});

test('Settings, Undo: the keyboard goes back to what was changed, not to the top', () => {
  const { page, $ } = screenOf({ 'save-bar': ['undo'] }), field = page.createElement('input'), top = page.createElement('h1'), hear = {};
  const form = { addEventListener: (type, fn) => { hear[type] = fn; }, querySelector: () => null };
  runs(piece('panel.js', 'let lastField = null;', '\n});'), { $, form, dirty: true, note() {}, drawSettings: () => top.focus(), loadSettings() {} });
  hear.focusin({ target: field }); $('undo').focus(); hear.focusin({ target: $('undo') }); $('undo').say('click');
  assert.equal(page.activeElement, field);
});

test('a game for this computer: the keyboard is in the field, not lost with the button that is switched off', async () => {
  for (const id of ['app-build', 'app-build-glasses']) {
    const { page, $ } = screenOf();
    const build = runs(`${piece('panel.js', "async function build(request, failedId = ''", '\n}')}\nreturn build;`, { $, document: page, post: async () => ({ id: 'g' }), note() {}, t: (x) => x, ownApps: null, watching: '', watchTurn: 0, refreshApps: async () => {} });
    $(id).focus(); await build('pong'); assert.equal(page.activeElement, $('app-want'), id);
  }
});

/** The screen Apps and an app's own screen, on a page of stand-ins. */
async function appsScreen(t, computer) {
  const { makeOwnApps } = await import('../panel/builder.js'), { builderView, makeBuilder } = await import('../builder/model.mjs');
  const { page, $ } = screenOf({ 'app-one': ['app-part', 'app-end'], 'own-back': ['back-button'], wish: ['app-want', 'app-build-glasses'], 'app-here': ['app-build'] });
  const was = { document: globalThis.document, Option: globalThis.Option };
  globalThis.document = Object.assign(page, { getElementsByName: () => [], querySelector: () => null });
  globalThis.Option = class { constructor(text, value) { Object.assign(this, { text, value }); } };
  t.after(() => Object.assign(globalThis, was));
  const get = async (name) => (name === 'own-apps' ? { apps: [], jobs: [], putAway: 0, ideas: [], connectors: [], has: [], builder: builderView({}, makeBuilder({}, { cloud: false })), ...computer() } : { samples: {} });
  const own = makeOwnApps({ $, get, call() {}, say() {}, buildPage: async () => true, tryIt() {}, typedEnter: () => false, post: async () => ({}), back() {} });
  await own.refresh();
  return { own, page, $, act: (box, name) => $(box).querySelectorAll('button').find((b) => b.dataset.act === name) };
}

test('Escape on "Put away" keeps the app and stays on its screen, with the keyboard on "Put away"', async (t) => {
  const s = await appsScreen(t, () => ({ apps: [{ id: 'score', name: 'Score', about: 'Keeps score', included: true, uses: [], allowed: [] }] }));
  s.own.show('score'); s.act('app-end', 'delete').press(); const keep = s.act('app-end', 'keep');
  s.$('app-one').say('keydown', { key: 'Escape', target: keep });
  assert.equal(s.act('app-end', 'keep'), undefined); assert.equal(s.page.activeElement, s.act('app-end', 'delete')); assert.ok(s.page.activeElement);
});

test('"Bring back the ones you put away" and "on this computer instead": the field has the keyboard after the line is gone', async (t) => {
  let away = 1;
  const s = await appsScreen(t, () => ({ putAway: away }));
  s.$('back-button').focus(); away = 0; await s.$('own-back').onclick(); assert.equal(s.page.activeElement, s.$('app-want'));
  s.$('app-want').value = 'pong'; s.$('app-build').focus(); await s.$('app-build').onclick(); assert.equal(s.page.activeElement, s.$('app-want'));
});

test('the apps put away come back with the keyboard on one of them, not on the page (everybody 8)', async (t) => {
  let away = 1, apps = [];
  const s = await appsScreen(t, () => ({ apps, putAway: away }));
  s.$('app-want').focus = () => {};                       // the chat's line stands for the field: it takes no keyboard
  s.$('back-button').focus(); away = 0; apps = [{ id: 'score', name: 'Score', about: 'Keeps score', included: true, uses: [], allowed: [] }]; await s.$('own-back').onclick();
  assert.equal(s.page.activeElement, s.act('came-list', 'open')); assert.ok(s.page.activeElement);
});

test('a card with made-up people says "Example" to a screen reader too, on Apps and on Home', async (t) => {
  const s = await appsScreen(t, () => ({ apps: [{ id: 'next-meeting', name: 'Next Meeting', about: 'x', included: true, uses: [], allowed: [] }] }));
  assert.equal(s.$('came-list').querySelector('button').attrs['aria-label'], 'Try Next Meeting on this computer, Example');
  const { page, $ } = screenOf();
  const draw = runs(`${piece('panel.js', 'function drawHomeApps() {', '\n}')}\nreturn drawHomeApps;`, { $, homeApps: '', SHOW: [], pageLanguage: () => 'en', inScreen: (x, v = {}) => x.replace('{n}', v.n), tryThis() {}, setTimeout() {},
    el: (tag, cls, text) => Object.assign(page.createElement(tag), { className: cls, textContent: text ?? '' }), ownApps: { pictures: async () => [{ name: 'Next Meeting', person: true, canvas: page.createElement('canvas') }] } });
  draw(); await settle();
  assert.equal($('home-apps').querySelector('button').attrs['aria-label'], 'Try Next Meeting on this computer, Example');
});

test('every app that comes along and shows something made up says "Example", on the card or in its picture; the timer, the games and the sky have nothing to say it of', async (t) => {
  const dir = new URL('../glassapps/included/', import.meta.url), ids = fs.readdirSync(dir), marked = ids.filter((id) => /"EXAMPLE"/.test(fs.readFileSync(new URL(`${id}/sample.json`, dir), 'utf8')));
  const s = await appsScreen(t, () => ({ apps: ids.map((id) => ({ id, name: id, about: 'x', included: true, uses: [], allowed: [] })) }));
  s.$('came-all').onclick();
  const cards = [...s.$('came-list').querySelectorAll('button'), ...(s.$('fun-list')?.querySelectorAll('button') ?? [])], without = cards.map((b) => b.attrs['aria-label'] ?? '').filter((l) => / on this computer$/.test(l)).map((l) => l.slice(4, -17));
  assert.deepEqual([marked.sort(), cards.length], [['far-windows', 'ready-together'], ids.length]);
  assert.deepEqual(without.filter((id) => !marked.includes(id)).sort(), ['draw-this', 'focus-tree', 'look-up', 'mind-reader', 'score', 'spin-it', 'three-cards']);
});

const press = (s, label) => s.box.querySelectorAll('button').find((b) => b.attrs['aria-label'] === label || b.textContent === label).press();
/** The question is a group that is heard with its buttons; Escape keeps, and the keyboard is back on what asked. */
function asked(s, words) {
  const group = s.page.activeElement.closest('[role=group]');
  assert.ok(group, 'a group'); const name = s.box.querySelector(`#${group.attrs['aria-labelledby']}`); assert.match(name.textContent, words);
  return (key = 'Escape') => { group.say('keydown', { key }); };
}

test('Notes: the question before deleting is heard, Escape keeps, and the keyboard is not lost', async (t) => {
  let items = [{ id: 'k1', text: 'one', at: 1 }, { id: 'k2', text: 'two', at: 2 }];
  const s = part(t, kept.mount, { kept: () => ({ on: true, encryptedOnly: false, file: 'k', items }), 'kept-delete': () => { items = items.slice(1); return {}; } });
  s.load(); await settle();
  press(s, 'Delete: one'); asked(s, /Delete it for good/)(); assert.equal(s.page.activeElement.attrs['aria-label'], 'Delete: one');
  press(s, 'Delete all notes'); asked(s, /Delete 2 things/)(); assert.equal(s.page.activeElement.textContent, 'Delete all notes');
  press(s, 'Delete: one'); press(s, 'Delete for good: one'); await settle();
  assert.equal(s.page.activeElement, s.box.querySelector('#kept-new'), 'the search is gone with the second note');
});

test('Flash cards: after Cancel and after Delete the keyboard is on "Write cards"', async (t) => {
  let sets = SETS;
  const s = part(t, cards.mount, { cards: () => sets, 'cards-delete': () => (sets = { ...SETS, sets: [] }) }); s.load(); await settle(); openAll(s.box);
  s.button('Write cards').press(); s.button('Cancel').press(); assert.equal(s.page.activeElement, s.button('Write cards'));
  s.button('Delete').press(); s.button('Delete').press({ detail: 1 }); await settle(); assert.equal(s.page.activeElement, s.button('Write cards'));
});

test('Papers: the question before deleting is heard, Escape keeps, and "deleted" is said once', async (t) => {
  const two = { papers: [{ id: 'a', name: 'A', kind: 'text', chars: 10, added: 1 }, { id: 'b', name: 'B', kind: 'text', chars: 10, added: 1 }], plain: false, most: 1000 };
  const s = part(t, papers.mount, { papers: two, 'papers-delete': {} }), wait = () => new Promise((r) => { setTimeout(r, 5); }); s.load(); await settle();
  press(s, 'Delete: A'); await wait(); asked(s, /Delete this paper/)(); await wait(); assert.equal(s.page.activeElement.attrs['aria-label'], 'Delete: A');
  press(s, 'Delete all papers'); await wait(); asked(s, /Delete all 2 papers/)(); await wait(); assert.equal(s.page.activeElement.textContent, 'Delete all papers');
  assert.doesNotMatch(code('panel/papers.js'), /note\(what, 'good'\); say\(what\)/);
});

test('Connectors: the question before disconnecting is heard, Escape keeps, and a note has one place that says it', async (t) => {
  const list = { list: [{ id: 'mine', name: 'My calendar', kind: 'calendar', service: '', state: 'ready', where: '' }], calendars: CALENDARS, services: SERVICES, todos: [], encryptedOnly: false, cloudOk: '', cloud: '', workIq: false };
  const s = part(t, (box, page) => { mountConnect(box, { ...page, tryIt() {} })(); }, { connect: list, 'connect-tools': { tools: [] } }); await settle();
  press(s, 'Change: My calendar'); await settle(); press(s, 'Disconnect');
  asked(s, /Disconnect it\?/)(); assert.equal(s.page.activeElement.textContent, 'Disconnect');
  assert.equal(s.box.querySelector('#connect-note').attrs.role, undefined, 'say() says it');
});

test('Names: the question before "Delete all" is heard, and Escape keeps them', async (t) => {
  const s = part(t, names.mount, { words: { words: [{ word: 'Siobhan', says: [] }, { word: 'Aoife', says: [] }] } }); s.load(); await settle();
  press(s, 'Remove all'); asked(s, /Remove all of them/)(); assert.equal(s.page.activeElement.textContent, 'Remove all');
});

/** A page for Try it's own file (panel/look.js). */
function tryIt(t) {
  const was = { document: globalThis.document, MutationObserver: globalThis.MutationObserver };
  t.after(() => Object.assign(globalThis, was));
  const { page, $ } = screenOf(), said = [];
  globalThis.document = Object.assign(page, { body: page.createElement('body') }); globalThis.MutationObserver = class { observe() {} };
  return { page, $, said };
}

test('Try it: what a tap or typed words change in an app is said once when it comes from the computer; a timer\'s seconds are not said', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const { $, said } = tryIt(t);
  const view = (n, words) => ({ view: { id: 's1', n, lines: [words] } });
  let touched = 0;
  const look = makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say: (text) => said.push(text), busy: () => false, tryIt() {}, build() {}, call: async () => new Promise(() => {}),
    post: async (name) => (name === 'do/app-open' ? view(1, 'first screen') : name === 'do/app-touch' ? view(2 + touched++, `screen after tap ${touched}`).view : {}) });
  look.play({ id: 'plan', name: 'Time Plan' }, 'en', () => {}); await settle();
  assert.match(said.at(-1), /first screen/, 'its first screen is heard when it is there');
  said.length = 0; $('t-tap').onclick(); await settle();
  assert.equal(said.filter((x) => /after tap 1/.test(x)).length, 1, String(said));
  look.stop(); look.open({ kind: 'timer', do: 'set', seconds: 90, lang: 'en' }); await settle(); said.length = 0;
  for (let i = 0; i < 5; i++) t.mock.timers.tick(1000);
  assert.deepEqual(said, []);
});

/** The part "Hears better" of Settings, with stand-ins: draw it, press its button. */
function hearing(settings, more = {}) {
  const { $, page } = screenOf(), wrote = new WeakMap(), at = { settings: { language: 'en', ...settings }, health: null, dirty: false, sent: [], drawn: 0, changed: 0, ...more };
  $('language').value = 'en'; $('better-hearing').checked = Boolean(settings.betterHearing);
  const names = { $, at, BETTER_HEARS: ['en', 'zh'], wrote, document: page, news: (el, text) => { if (wrote.get(el) === text) return false; wrote.set(el, text); el.textContent = text; return true; },
    chat: { rest() { at.rested = true; } }, post: async (route, body) => { at.sent.push([route, body]); return at.answer(); }, refreshHealth: async () => { at.health = at.then; } };
  const source = piece('panel.js', 'let betterDoing = false', "betterDoing = false; drawHearing();\n}").concat('\n', piece('panel.js', 'function backAgain() {', '\n}\n')).replace(/\b(settings|health|dirty|asSaved)\b(?=[ ?.,)=;])(?!')/g, 'at.$1');
  return { $, at, page, ...runs(`const pauseWanted = false, drawSettings = () => { at.drawn += 1; }, changed = () => { at.changed += 1; }; let away = true;\n${source}\nreturn { drawHearing, setUpHearing, backAgain };`, names) };
}
test('"Hears better" is not read out again for each percent of its download', () => {
  const { $, at, drawHearing: draw } = hearing({ betterHearing: true }), live = () => $('better-note').attrs['aria-live'];
  at.health = { stt: { ok: false, note: 'Downloading 4%.' } }; draw();
  at.health = { stt: { ok: false, note: 'Downloading 5%.' } }; draw(); assert.equal(live(), 'off');
  at.health = { stt: { ok: true, note: 'In use.' } }; draw(); assert.equal(live(), 'polite');
});

test('a choice whose box is hidden has the whole width for its words, not the narrow column of the box', () => {
  assert.match(sheet(), /\.option \{ display: grid; grid-template-columns: 20px 1fr/);
  assert.match(sheet(), /\.option:has\(> input\[hidden\]\) \{ display: block/);
});
test('"Set it up for me" beside an open change: another window\'s save is not covered up, and a key just used on Home is no fault', async () => {
  const better = { name: 'The better one', here: false };
  const { at, $, setUpHearing } = hearing({ betterHearing: false, better, mark: 'as read' }, { dirty: true, asSaved: '' });     // '': what is saved is another now (the key on Home)
  at.answer = () => ({ language: 'en', betterHearing: true, better, mark: 'newer' });
  await setUpHearing();
  assert.deepEqual(at.sent, [['settings', { setUpHearing: true, mark: 'as read' }]], 'the bridge says no when another window saved meanwhile');
  assert.deepEqual([$('better-note').textContent, at.asSaved, at.changed], ['', '', 1]);
  at.dirty = false; await setUpHearing();
  assert.deepEqual(at.sent[1], ['settings', { setUpHearing: true }], 'with nothing open the page shows what is saved, whoever saved it');
});
test('"CanUEven has stopped" does not stay beside the button once it runs again', async () => {
  const { at, $, page, drawHearing, setUpHearing, backAgain } = hearing({ betterHearing: false, better: { name: 'The better one', here: false } });
  for (const id of ['settings', 'apps', 'connectors', 'things']) $(id).hidden = true;
  page.querySelectorAll = () => [$('better-note')];
  at.answer = () => { throw new Error('CanUEven has stopped. Start it again.'); }; await setUpHearing();
  assert.match($('better-note').textContent, /has stopped/);
  backAgain(); drawHearing();
  assert.doesNotMatch($('better-note').textContent, /has stopped/);
});
test('"Hears better" that is not here yet is one button: pressed, it is switched on, its progress stands there, then "In use."; a failure has "Try again"', async () => {
  const better = { name: 'The better one', here: false };
  const { $, at, page, drawHearing: draw, setUpHearing } = hearing({ betterHearing: false, better, mark: 'm' }, { dirty: true, asSaved: '{"language":"en","betterHearing":false,"sendAfterPause":false}' });
  const seen = () => ['better-hearing', 'licence', 'better-set-up', 'better-again', 'better-note'].filter((id) => !$(id).hidden);
  at.health = { stt: { ok: true, model: 'The standard one' } }; draw();
  assert.deepEqual(seen(), ['licence', 'better-set-up'], 'the licence before the press, and no box beside the button');
  at.answer = () => { throw new Error('The disk is full.'); }; await setUpHearing();
  assert.deepEqual([seen(), $('better-note').textContent, at.rested], [['licence', 'better-set-up', 'better-note'], 'The disk is full.', undefined]);
  at.answer = () => ({ language: 'en', betterHearing: true, better }); at.then = { stt: { ok: true, model: 'The better one', note: 'Being downloaded, 3% done.' } };
  $('better-set-up').focus(); await setUpHearing();
  assert.deepEqual(at.sent.at(-1), ['settings', { setUpHearing: true, mark: 'm' }]);
  assert.deepEqual([seen(), $('better-hearing').checked, $('better-note').textContent], [['better-hearing', 'better-note'], true, 'Being downloaded, 3% done.']);
  assert.equal(page.activeElement, $('better-hearing'), 'the keyboard is not lost with the button');
  assert.ok(at.rested, 'the chat no longer says to press the button');
  assert.deepEqual([at.asSaved, at.drawn], ['{"language":"en","betterHearing":true,"sendAfterPause":false}', 0], 'what else was changed on the page stays, unsaved');
  at.health = { stt: { ok: true, failed: true, model: 'The better one', note: 'It was refused.' } }; draw();
  assert.deepEqual(seen(), ['better-hearing', 'better-again', 'better-note']);
  at.health = { stt: { ok: true, model: 'The better one' } }; draw();
  assert.deepEqual([seen(), $('better-note').textContent], [['better-hearing', 'better-note'], 'In use.']);
  at.health = { stt: { ok: true, model: 'The standard one' } }; draw();
  assert.equal($('better-note').textContent, 'Setting it up...', 'not said to be in use before it is');
  // switched off again, and here from before: the box, as ever
  Object.assign(at.settings, { betterHearing: false, better: { ...better, here: true } }); $('better-hearing').checked = false; draw();
  assert.deepEqual(seen(), ['better-hearing']);
  $('better-hearing').checked = true; draw(); assert.deepEqual(seen(), ['better-hearing', 'licence']);
});

test('"More to say" has its headings one step under the title', () => {
  assert.match(code('panel/look.js'), /make\('h2', '', words\[lang\]\[0\]\)/);
});

// Found with the computer's screens zoomed, with large text set in the browser, in a narrow window and under a finger.
const sheet = () => fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8').match(/<style>([^]*?)<\/style>/)[1].replace(/\/\*[^]*?\*\//g, '');
/** What stands inside every @media block that begins like this, as one text. */
function media(query) {
  const css = sheet(); let found = '';
  for (let at = css.indexOf(`@media ${query}`); at >= 0; at = css.indexOf(`@media ${query}`, at + 1)) {
    let deep = 0;
    for (let i = css.indexOf('{', at); i < css.length; i++) {
      deep += { '{': 1, '}': -1 }[css[i]] ?? 0;
      if (!deep) { found += css.slice(css.indexOf('{', at) + 1, i); break; }
    }
  }
  return found;
}

test('zoomed to 400%, the code for the phone is no taller than the window', () => {
  assert.match(media('(max-width: 800px)'), /\.setup \.code \{ width: min\(240px, calc\(100vh - 48px\)\); \}/);
});

test("large text set in the browser makes the screens' text larger: sizes and line heights follow it", () => {
  const fixed = sheet().split(/[;{}]/).filter((d) => /^\s*(font|font-size|line-height)\s*:/.test(d) && /\dpx/.test(d) && !/clamp\(9px/.test(d));       // the small picture of a display is a picture
  assert.deepEqual(fixed.map((d) => d.trim()), []);
  // a box around words grows with them; the line that marks the screen one is on keeps step with the menu's rows
  assert.doesNotMatch(sheet(), /\.(name|menu button|lang|back|tabs button|field input|pick select) \{[^{}]*[ ;{]height: \d+px/);
  assert.match(sheet(), /\.menu::before \{[^}]*translateY\(calc\(var\(--at, 0\) \* var\(--row\)\)\)/);
});

test('in a narrow window the choices in Settings are short enough to read, each under its name', () => {
  const page = fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8');
  for (const id of ['language', 'chinese']) assert.match(page, new RegExp(`<label class="small soft over" for="${id}">`), id);
  const choices = [...page.match(/<select id="language"[^]*?id="better-part"/)[0].matchAll(/<option [^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.equal(choices.length, 5);
  choices.push(...[...fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8').matchAll(/'((?:Whichever|Any )[^'\n]*)'/g)].map((m) => m[1]));
  for (const words of choices) assert.ok(words.length <= 24, words);
});

test('in a narrow window the example in a field and a short answer on Try it fit', () => {
  const narrow = media('(max-width: 480px)');
  assert.match(narrow, /\.field :is\(input, textarea\) \{ font-size: 1rem;/);
  assert.match(narrow, /#lens \{ font-size: 1rem; line-height: 1\.375rem; padding: 12px 16px; \}/);
});

test('under a finger what can be pressed is 44 high and wide; with a mouse nothing changes', () => {
  const touch = media('(pointer: coarse)');
  for (const what of ['.menu', '.lang', '.where > summary', '.tabs button', '.back', 'details.short > summary', 'button.text', '.buttons > a.text', '#line-workiq p.small > a.text', '.calendar .numbers a.text', '.option']) assert.ok(touch.includes(what), what);
  assert.match(touch, /min-height: 44px; min-width: 44px/);
});

// Found by the second reader: keyboard help must not move a person who clicks or taps.
test('Settings, Undo and Build with a click or a tap: the page does not jump and no field takes the keyboard', async () => {
  const { page, $ } = screenOf({ 'save-bar': ['undo'] }), field = page.createElement('input'), top = page.createElement('h1'), hear = {};
  const form = { addEventListener: (type, fn) => { hear[type] = fn; }, querySelector: () => null };
  const listeners = {}; $('undo').addEventListener = (type, fn) => { listeners[type] = fn; };
  runs(piece('panel.js', 'let lastField = null;', '\n});'), { $, form, dirty: true, note() {}, drawSettings: () => top.focus(), loadSettings() {} });
  hear.focusin({ target: field }); $('undo').focus(); listeners.click({ detail: 1 });
  assert.equal(page.activeElement, top, 'nothing but the drawing moved the focus');

  const s = screenOf();
  const build = runs(`${piece('panel.js', "async function build(request, failedId = ''", '\n}')}\nreturn build;`, { $: s.$, document: s.page, post: async () => ({ id: 'g' }), note() {}, t: (x) => x, ownApps: null, watching: '', watchTurn: 0, refreshApps: async () => {} });
  s.$('app-build').matches = () => false;                      // tapped: no focus ring
  s.$('app-build').focus(); await build('pong'); assert.notEqual(s.page.activeElement, s.$('app-want'));
});

test('a note kept or forgotten by its button beside the display: the question leaves the display and nothing is taken back; a tap there tells the chat', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const { $ } = tryIt(t), posts = [], settled = [];
  const look = makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say() {}, busy: () => false, tryIt() {}, build() {}, call: async () => new Promise(() => {}), post: async (name) => { posts.push(name); return { ok: true }; }, settled: (id) => settled.push(id) });
  const item = { id: 'k', at: 1, text: 'my locker is 112' }, keep = { kind: 'kept', do: 'keep', id: 'k', text: item.text, lang: 'en' };
  for (const [tool, entry, asks] of [[keep, keep, /Keep this/]]) {
    look.open(tool); assert.match($('lens').textContent, asks);
    look.confirmed({ ...entry, id: 'another' }); assert.match($('lens').textContent, asks, 'another note was answered');
    look.confirmed(entry); await settle(); assert.doesNotMatch($('lens').textContent, /locker|Keep|Forget|kept/); assert.deepEqual(posts, []);
  }
  look.open(keep); t.mock.timers.tick(2000); $('t-tap').onclick(); await settle(); assert.deepEqual([posts, settled], [['do/kept-yes'], ['k']]);
});

test('Try it: an order and a question in one sentence: the timer runs on, and the answer is read, before or after the tool', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const { $ } = tryIt(t);
  const look = makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say() {}, busy: () => false, tryIt() {}, build() {}, call: async () => new Promise(() => {}), post: async () => ({}) });
  const timer = { kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' };
  assert.equal(look.answer({ also: [{ reply: 'Timer set.', tool: timer }] }), false, 'the words of the answer are shown');
  assert.ok(look.asking, 'and the page still works');
  look.answer({ tool: { do: 'x', kind: 'nothing-known' } });
  t.mock.timers.tick(601_000); await settle();
  assert.match($('lens').textContent, /Time/i, 'the timer that came with the question rings');
  assert.match(fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8'), /if \(mine === wipes && !await openTool\(r\)\) shows\.answers\([^\n]*r\.under/);
});

test('Send to glasses: the text stays in the box, shown or not, so it can be put right and sent again', async (t) => {
  let state = 'shown';
  const s = part(t, send.mount, { 'stage-send': { id: 'a' }, 'stage-sent': () => ({ state }) }), box = s.box.querySelector('textarea'), sends = async (words, meanwhile = words) => { box.value = words; s.button('Send').press(); box.value = meanwhile; await new Promise((r) => { setTimeout(r, 650); }); return box.value; };
  assert.equal(await sends('The code is 1234'), 'The code is 1234'); assert.equal(await sends('One', 'Two'), 'Two');
  state = 'gone'; assert.equal(await sends('Three'), 'Three');
  assert.deepEqual(s.posts.map(([, body]) => body.text), ['The code is 1234', 'One', 'Three']);
});

test('a game for this computer that was wished before an AI was chosen: what builds it and who gets the wish stands before the press, and a double press builds once', async () => {
  const COST = 'Built by GPT-6.3 Astra, 21 to 84 cents each. The wish is sent to OpenAI.', job = { state: 'failed', unchosen: true, error: 'No AI is chosen yet.' };
  const status = (ai, to) => runs(`${piece('panel.js', 'const canNow =', ';\n')}${piece('panel.js', 'function appStatus(a)', '\n}')}\nreturn appStatus;`, { ownApps: { ai: () => ai, sentTo: (stays) => (stays ? '' : to) }, t: (x) => x, pageLanguage: () => 'en', minutesSoFar: () => '', count: String });
  assert.equal(status('none', '')(job), 'Could not be built. No AI is chosen yet.');
  assert.equal(status('there', '')(job), 'There is an AI now, so this can be built.');
  assert.equal(status('there', COST)(job), `There is an AI now, so this can be built. ${COST}`);
  assert.equal(status('there', COST)({ state: 'failed', error: 'It broke.' }), `Could not be built. It broke. ${COST}`);
  const page = fakePage(), made = {}, sent = [], $ = (id) => (made[id] ??= page.createElement('button'));
  const build = runs(`${piece('panel.js', "async function build(request, failedId = ''", '\n}')}\nreturn build;`, { $, document: page, post: async (r) => { sent.push(r); return { id: 'g' }; }, note() {}, t: (x) => x, ownApps: null, watching: '', watchTurn: 0, refreshApps: async () => {} });
  await Promise.all([build('ping pong', 'old'), build('ping pong', 'old')]); assert.deepEqual(sent, ['apps/old/delete', 'apps']);
});

test('an app on its own screen that a new version takes the place of runs on there, however late the page hears that the change is done; one that ends leaves', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const { $ } = tryIt(t), looks = [], opened = []; let left = 0;
  const screen = (id, line) => ({ id, n: 1, lines: ['Push-Ups', line], home: null, reminders: [] });
  const look = makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say() {}, busy: () => false, tryIt() {}, build() {},
    call: (route) => new Promise((r) => { if (route.startsWith('do/app-look')) looks.push(r); }),
    post: async (name) => { if (name !== 'do/app-open') return {}; opened.push(name); return { view: screen(`s${opened.length}`, `goal ${opened.length}`) }; } });
  look.play({ id: 'push', name: 'Push-Ups' }, 'en', () => { left++; }); await settle();
  assert.match($('lens').textContent, /goal 1/);
  // the screen hears of the change first, and seconds go by before anything else does
  looks.shift()({ id: 's1', closed: true, anew: true, home: null, reminders: [] }); await settle(); t.mock.timers.tick(3000); await settle();
  assert.equal(left, 0, 'the page goes back to the list, away from "Changed" and "Undo"'); assert.match($('lens').textContent, /goal 2/);
  looks.pop()({ id: 's2', closed: true, home: null, reminders: [] }); await settle(); t.mock.timers.tick(3000); await settle();
  assert.equal(left, 1);
});
