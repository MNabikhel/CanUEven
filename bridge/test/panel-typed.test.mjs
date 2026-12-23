// My things: what is typed and not saved is not thrown away by a press somewhere else (panel/cards.js, panel/kept.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import cards from '../panel/cards.js';
import kept from '../panel/kept.js';
import { fakePage } from './fixtures/dom.mjs';

const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => { setImmediate(r); }); };
if (!globalThis.navigator) globalThis.navigator = { languages: ['en'] };   // Node.js 20 has none, every browser does

async function mount(t, part, answers) {
  const page = fakePage(), box = page.createElement('div'), was = { document: globalThis.document, add: globalThis.addEventListener };
  globalThis.document = page; globalThis.addEventListener = () => {};
  t.after(() => { globalThis.document = was.document; globalThis.addEventListener = was.add; });
  const answer = async () => structuredClone(answers);
  let open;
  part.mount(box, { get: answer, post: answer, say() {}, count() {}, call() {}, shown: (fn) => { open = fn; } });
  open(); await settle();
  const buttons = (words) => box.querySelectorAll('button').filter((b) => b.textContent === words);
  return { box, buttons, press: async (words, nth = 0) => { buttons(words)[nth].press(); await settle(); } };
}

const SETS = { today: '2026-01-01', sets: ['Spanish', 'French'].map((title) => ({ id: title, title, due: 0, cards: [{ front: 'a', back: 'b', due: '2026-02-01' }] })) };

test('flash cards: Change at another set asks before typed cards are lost, and Delete all keeps a new set', async (t) => {
  const s = await mount(t, cards, SETS), title = s.box.querySelector('#cards-title'), text = s.box.querySelector('#cards-text');
  await s.press('Write cards'); title.value = 'German'; text.value = 'hund = dog';
  await s.press('Change'); assert.deepEqual([title.value, text.value], ['German', 'hund = dog'], 'asked first');
  await s.press('Keep it'); assert.equal(title.value, 'German');
  await s.press('Delete all cards'); await s.press('Delete', s.buttons('Delete').length - 1);
  assert.deepEqual([title.value, text.value], ['German', 'hund = dog'], 'what was never saved is not among the cards that are deleted');
  await s.press('Change'); await s.press('Throw it away'); assert.equal(title.value, 'Spanish', 'a yes goes on');
  await s.press('Change', 1); assert.equal(title.value, 'French', 'with nothing typed, one press is enough');
});

const NOTES = { on: true, file: 'x', items: [{ id: 'one', text: 'First note', at: 0 }, { id: 'two', text: 'Second note', at: 0 }] };

test('notes: an unsaved change is not dropped by Change, Delete or Delete everything at another one', async (t) => {
  const s = await mount(t, kept, NOTES), field = () => s.box.querySelector('[data-name=field]');
  await s.press('Change'); field().value = 'First, changed'; field().say('input');
  await s.press('Change'); assert.equal(field()?.value, 'First, changed', 'asked first');
  await s.press('Keep it'); await s.press('Delete'); await s.press('Keep it'); assert.equal(field()?.value, 'First, changed');
  await s.press('Delete all notes'); await s.press('Keep them'); assert.equal(field()?.value, 'First, changed');
  await s.press('Change'); await s.press('Throw it away'); assert.equal(field().value, 'Second note');
});
