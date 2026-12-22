// Kept data that is damaged must not stop Time Plan or Day Board, and what is sound beside it must stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from './fixtures/glassapp.mjs';

const MIN = 60000, AT = +new Date(2026, 11, 22, 17, 0), DAY = '2026-12-22';
const block = (title, from, more) => ({ title, said: 20, from: AT + from * MIN, min: 20, ...more });
const running = (blocks, more) => ({ plan: { blocks, begin: AT, until: AT + 120 * MIN, at: AT, last: null, ...more } });
const good = block('Read the report', 0), other = block('Water the plants', 40);
const card = (id, text, pile = 'now') => ({ id, text, pile });

async function use(id, kept, options) {
  const a = open(id, { kept: structuredClone(kept), at: new Date(AT + 2 * MIN), ...options });
  await a.start();
  for (const what of ['tap', 'down', 'tap', 'up', 'up', 'tap', 'down']) await a[what]();
  return a;
}

const PLANS = {
  'no block at all': running([null]),
  'a name that is a list': running([good, block([], 20), other]),
  'a name that is an object': running([good, block({}, 20)]),
  'a block that is a number': running([good, 5]),
  'no said minutes': running([good, block('Walk', 20, { said: undefined })]),
  'minutes that are words': running([good, block('Walk', 20, { min: 'x' })]),
  'a huge number of minutes': running([block('Walk', 0, { min: 1e15, said: 1e15 })]),
  'a start that is empty': running([block('Walk', 0, { from: '' })]),
  'an end that is nonsense': running([block('Walk', 0, { was: {} })], { until: [] }),
  'a last plan that is nonsense': { plan: { blocks: [], last: { items: [null, { title: 5 }], ended: 'x' } } },
};
for (const [name, kept] of Object.entries(PLANS)) test(`Time Plan goes on with ${name}`, () => use('two-hour-plan', kept));

test('Time Plan keeps the sound blocks beside a damaged one', async () => {
  const a = open('two-hour-plan', { kept: running([good, null, block([], 20), other]), at: new Date(AT + 2 * MIN) });
  await a.start();
  assert.deepEqual(a.kept.plan.blocks.map((b) => b.title), ['Read the report', 'Water the plants']);
  assert.equal(a.kept.plan.blocks[1].from, other.from);
});

test('Time Plan writes nothing over a plan it cannot read', async () => {
  const kept = { plan: { blocks: [null], last: null } }, a = open('two-hour-plan', { kept: structuredClone(kept) });
  await a.start();
  assert.deepEqual(a.kept, kept);
});

const own = (cards, day = DAY) => ({ own: { day, cards } });
const BOARDS = {
  'no card at all': own([null]),
  'words that are a number': own([card('a', 5)]),
  'words that are a list': own([card('a', [])]),
  'words that are an object': own([card('a', {}), card('b', 'Call Mum')]),
  'a pile that is nonsense': own([card('a', 'Call Mum', {})]),
  'a week that is words': { ...own([card('a', 'Call Mum')]), week: 'x' },
};
for (const [name, kept] of Object.entries(BOARDS)) test(`Day Board goes on with ${name}`, () => use('day-board', kept));

test('Day Board keeps the sound cards beside damaged ones', async () => {
  const a = open('day-board', { kept: own([null, card('a', 'Call Mum'), card('b', {}), card(null, 'Buy milk', 'x'), card('c', 'Post it', 'done')], 7), at: new Date(AT) });
  await a.start();
  assert.deepEqual(a.kept.own.cards.map((c) => c.text), ['Call Mum', 'Buy milk', 'Post it']);
});

const todos = (tool) => (tool === 'todos' ? { todos: [{ id: '1', text: 'Pay the bill' }, { id: '2', text: 'Call Sam' }] } : {});
const PILES = { 'places that are no list': { at: {} }, 'a place that is nothing': { at: [null] }, 'waiting ones that are a number': { waits: 5 }, 'a count that is words': { done: 'x' } };
for (const [name, piles] of Object.entries(PILES)) test(`Day Board with a to-do list goes on with ${name}`, async () => {
  const a = open('day-board', { kept: { piles: { day: DAY, at: [], waits: [], done: 0, ...piles } }, use: todos, at: new Date(AT) });
  await a.start();
  assert.match(a.text, /Pay the bill/);
});
