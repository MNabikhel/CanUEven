// My things, Memory: the screen drawn and pressed, with a made-up computer behind it.
import test from 'node:test';
import assert from 'node:assert/strict';
import memory from '../panel/memory.js';
import { PARTS } from '../panel/index.js';
import { fakePage } from './fixtures/dom.mjs';

const settle = () => new Promise((r) => setTimeout(r, 10));
const lines = () => [
  { id: 'a1', at: Date.now() - 1000, said: 'The party is on Friday <b>', answer: 'Noted.', looked: false, via: '', app: '' },
  { id: 'b2', at: Date.now() - 2000, said: 'When is my next meeting?', answer: '', looked: true, via: '', app: '' },
];

async function open(more = {}) {
  const page = fakePage(), had = globalThis.document;
  globalThis.document = page;
  const box = page.createElement('div'), asked = [], sent = [], numbers = [], show = [];
  const state = { on: true, keep: 'year', total: 2, damaged: 0, damagedSettings: false, cloud: '', cloudMemory: false, workIq: false, days: [{ day: '2026-12-21', count: 2 }], lines: lines(), ...more };
  memory.mount(box, { get: async (name) => { asked.push(name); return structuredClone(state); }, post: async (name, body) => { sent.push([name, body]); return { ok: true }; }, say() {}, shown: (fn) => show.push(fn), count: (t) => numbers.push(t), call() {} });
  show[0]();
  await settle();
  const $ = (what) => box.querySelector(what);
  const press = async (inside, words) => { const b = $(inside).querySelectorAll('button').find((x) => x.textContent === words); assert.ok(b, `${words} in ${inside}`); b.press(); await settle(); };
  return { page, box, state, asked, sent, numbers, $, press, seen: (what) => page.seen($(what), box), done() { globalThis.document = had; } };
}

test('Memory is a part of My things, next to Notes', () => {
  assert.equal(PARTS.indexOf(memory), PARTS.findIndex((p) => p.id === 'kept') + 1);
});

test('the words are shown as text and never translated, and a looked-up answer says so', async () => {
  const s = await open();
  try {
    const titles = s.box.querySelectorAll('.title');
    assert.equal(titles[0].textContent, 'The party is on Friday <b>');
    assert.equal(titles[0].translate, false);
    assert.match(s.$('[data-id="a1"]').textContent, /Answered:.*Noted\./);
    assert.match(s.$('[data-id="b2"]').textContent, /was looked up/);
    assert.equal(s.$('#memory-on').checked, true);
    assert.equal(s.numbers.at(-1), '2');
    assert.ok(!s.seen('#memory-cloud-row'), 'no cloud tick without a cloud model');
    assert.ok(!s.seen('#memory-damaged'));
  } finally { s.done(); }
});

test('the switch, how long, and the cloud tick', async () => {
  const s = await open({ on: false, cloud: 'Claude', damaged: 2, damagedSettings: true });
  try {
    assert.equal(s.$('#memory-on').checked, false);
    assert.ok(s.seen('#memory-cloud-row'));
    assert.match(s.$('#memory-cloud-row').textContent, /Claude may get remembered lines/);
    assert.equal(s.$('#memory-cloud').checked, false);
    assert.ok(s.seen('#memory-damaged') && s.seen('#memory-damaged-switch'));
    s.$('#memory-on').checked = true; s.$('#memory-on').say('change'); await settle();
    s.$('#memory-keep').value = 'month'; s.$('#memory-keep').say('change'); await settle();
    s.$('#memory-cloud').checked = true; s.$('#memory-cloud').say('change'); await settle();
    assert.deepEqual(s.sent, [['memory-switch', { on: true }], ['memory-switch', { keep: 'month' }], ['memory-switch', { cloudMemory: true }]]);
  } finally { s.done(); }
});

test('search and day go to the computer; each Delete asks first', async () => {
  const s = await open();
  try {
    s.$('#memory-find').value = 'party & cake'; s.$('#memory-find').say('input'); await settle();
    assert.equal(s.asked.at(-1), 'memory?q=party+%26+cake');
    assert.ok(!s.seen('#memory-this-day'));
    s.$('#memory-day').value = '2026-12-21'; s.$('#memory-day').say('change'); await settle();
    assert.equal(s.asked.at(-1), 'memory?q=party+%26+cake&day=2026-12-21');

    await s.press('[data-id="a1"]', 'Delete');
    assert.equal(s.sent.length, 0);
    await s.press('[data-id="a1"]', 'Delete');
    await s.press('#memory-this-day', 'Delete this day');
    assert.match(s.$('#memory-this-day').textContent, /2 lines from this day/);
    await s.press('#memory-this-day', 'Delete this day');
    await s.press('#memory-all', 'Delete everything');
    assert.match(s.$('#memory-all').textContent, /Only the memory goes/);
    await s.press('#memory-all', 'Keep them');
    await s.press('#memory-all', 'Delete everything');
    await s.press('#memory-all', 'Delete everything');
    assert.deepEqual(s.sent, [['memory-delete', { id: 'a1' }], ['memory-delete', { day: '2026-12-21' }], ['memory-delete', { all: true }]]);
  } finally { s.done(); }
});

test('off with nothing kept: only the switch', async () => {
  const s = await open({ on: false, total: 0, days: [], lines: [] });
  try {
    for (const id of ['#memory-keep', '#memory-find', '#memory-none', '#memory-this-day', '#memory-all']) assert.ok(!s.seen(id), id);
  } finally { s.done(); }
});
