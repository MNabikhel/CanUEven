// The browser asks before the page is closed or loaded again while something on My things is typed and not saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import cards from '../panel/cards.js';
import kept from '../panel/kept.js';
import papers from '../panel/papers.js';
import { talks } from '../panel/stage.js';
import { fakePage } from './fixtures/dom.mjs';

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => { setImmediate(r); }); };

async function mount(t, part, answer) {
  const page = fakePage(), box = page.createElement('div'), was = { document: globalThis.document, add: globalThis.addEventListener }, leaving = [];
  globalThis.document = page; globalThis.addEventListener = (type, run) => { if (type === 'beforeunload') leaving.push(run); };
  t.after(() => { globalThis.document = was.document; globalThis.addEventListener = was.add; });
  let open;
  part.mount(box, { get: async () => structuredClone(answer), post: async () => structuredClone(answer), say() {}, count() {}, call() {}, shown: (fn) => { open = fn; } });
  open(); await settle();
  /** Would closing the page now be asked about? */
  const asked = () => { let stop = false; for (const run of leaving) run({ preventDefault() { stop = true; } }); return stop; };
  return { box, asked };
}

test('a talk that is being written', async (t) => {
  const s = await mount(t, talks, { talks: [] }), text = s.box.querySelector('textarea');
  assert.equal(s.asked(), false);
  text.value = 'My first point'; assert.equal(s.asked(), true);
  text.value = ''; assert.equal(s.asked(), false);
});

test('flash cards that are being written', async (t) => {
  const s = await mount(t, cards, { today: '2026-01-01', sets: [] });
  assert.equal(s.asked(), false);
  s.box.querySelector('#cards-text').value = 'a = b'; assert.equal(s.asked(), true);
});

test('text that is pasted as a paper', async (t) => {
  const s = await mount(t, papers, { papers: [], plain: true, most: 1000 });
  assert.equal(s.asked(), false);
  s.box.querySelector('#papers-words').value = 'My lease'; assert.equal(s.asked(), true);
});

test('a note that is being written, or changed', async (t) => {
  const s = await mount(t, kept, { on: true, file: 'x', items: [{ id: 'one', text: 'First note', at: 0 }] }), fresh = s.box.querySelector('#kept-new');
  assert.equal(s.asked(), false);
  fresh.value = 'My locker is 112'; assert.equal(s.asked(), true); fresh.value = '';
  s.box.querySelector('[data-name=change]').press(); assert.equal(s.asked(), false, 'opened, nothing changed');
  const field = s.box.querySelector('[data-name=field]'); field.value = 'Other words'; field.say('input'); assert.equal(s.asked(), true);
});
