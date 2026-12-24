// The same sentence about a timer, a reminder or a list does the same on a page whether it is spoken to the glasses or
// typed into the chat on the computer: the real program, the real page (panel/chat.js, on stand-in elements) and the
// real glasses code of two windows that hold the same things.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';
import { fakePage } from './fixtures/dom.mjs';
import { startChat } from '../panel/chat.js';
import { makeTools } from '../glasses/index.js';

const nap = (ms) => new Promise((r) => { setTimeout(r, ms); });
let g, page, body, was, real;
before(async () => {
  g = await together();
  was = { document: globalThis.document, fetch: globalThis.fetch }; real = was.fetch; page = fakePage(); body = page.createElement('body');
  Object.assign(page, { body, head: page.createElement('head'), querySelector: (s) => body.querySelector(s), addEventListener() {}, removeEventListener() {} });
  globalThis.document = page;
  globalThis.fetch = (route, init = {}) => real(new URL(route, `${g.base}/k/${g.key}/`), { ...init, headers: { ...init.headers, Origin: g.base } });
});
after(async () => { Object.assign(globalThis, was); await g.close(); });

const glasses = () => makeTools({ draw() {}, get: async () => ({}), post: async (name, b) => g.call(`do/${name}`, b ?? {}), ask: async () => ({}) });
const state = (tools) => ({
  timers: tools.timers.map((t) => `${t.label || '-'}|${t.seconds}|${t.at ? 'at' : ''}|${t.remind ? 'remind' : ''}`).sort(),
  list: (tools.list?.items ?? []).map((i) => `${i.text}${i.done ? ' *' : ''}`),
});
const xTools = (tools) => ({ 'X-Tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') });
/** What is on both pages before the sentence: a kitchen timer, today's reminder and a list line, as the program makes them. */
async function held(kinds) {
  await g.call('reset', {});
  const said = { egg: 'set a timer for 10 minutes for eggs', mum: 'remind me in 20 minutes to call mum', milk: 'add milk to my shopping list' };
  const a = glasses(), b = glasses();
  for (const kind of kinds) {
    const r = await g.call('ask-text', { text: said[kind] }, xTools(a));
    assert.ok(r.tool, `${said[kind]}: ${r.reply}`);
    a.take(structuredClone(r.tool)); b.take(structuredClone(r.tool));
    a.away(); b.away();
  }
  await g.call('reset', {});
  return { a, b };
}
async function spoken(tools, text) {
  tools.away();
  const r = await g.call('ask-text', { text }, xTools(tools));
  for (const x of r.also ?? []) tools.behind(structuredClone(x.tool));
  if (r.tool) tools.take(structuredClone(r.tool));
  await nap(50);
  return r.reply;
}
/** Typed into the chat of the window that holds these tools; knows: false for a page that does not say what it holds. */
async function typed(tools, text, { knows = true } = {}) {
  const host = page.createElement('div'); body.append(host);
  const alarms = () => { const got = tools.timers.filter((t) => t.at).map(({ label, clock }) => ({ label, clock })); return got.length ? { alarms: got } : {}; };
  const sees = async () => ({ list: tools.list, timers: tools.timers, marks: tools.marks, around: { ...(tools.list ? { list: tools.list } : {}), ...(knows ? { timers: tools.timers } : {}), ...alarms() } });
  const lines = async () => (await (await fetch('chat')).json()).lines;
  const chat = startChat({ host, go() {}, at: () => ({ screen: 'home' }), language: () => 'en', tool: (x) => tools.take(x), held: sees });
  try {
    await nap(50);
    const before = (await lines()).at(-1)?.id, field = host.querySelector('input');
    field.value = text; field.say('input'); field.say('keydown', { key: 'Enter' });
    for (let i = 0; i < 1000; i++) {
      const last = (await lines()).at(-1);
      if (last && last.id !== before) { await nap(100); return last.text; }
      await nap(10);
    }
    return assert.fail(`no answer to ${text}`);
  } finally { chat.close(); }
}

const SENTENCES = [
  'cancel that reminder', 'cancel the reminder', 'cancel my reminder', 'delete the reminder', '取消提醒', '取消那个提醒', '删掉那个提醒',
  'stop the eggs timer', 'cancel the timer', 'stop all timers', 'add 5 minutes to the eggs timer', 'pause the eggs timer', 'how long is left',
  'stop all timers and reminders', 'cancel all reminders', 'set a timer for 3 minutes for tea', 'remind me in 30 minutes to stretch',
  'add bread to my shopping list', 'take milk off the list', 'clear the shopping list',
];
test('twenty sentences about timers, reminders and lists: typed does what spoken does', async () => {
  const differ = [];
  for (const text of SENTENCES) {
    const { a, b } = await held(['egg', 'mum', 'milk']);
    const said = await spoken(a, text), wrote = await typed(b, text);
    if (JSON.stringify(state(a)) !== JSON.stringify(state(b))) differ.push({ text, spoken: [said, state(a)], typed: [wrote, state(b)] });
  }
  assert.deepEqual(differ, []);
});

test('today\'s reminder on this page is called off by every way of typing it', async () => {
  for (const text of SENTENCES.slice(0, 7)) {
    const { b } = await held(['egg', 'mum']);
    const wrote = await typed(b, text);
    assert.deepEqual(state(b).timers.map((t) => t.split('|')[0]), ['eggs'], `${text}: ${wrote}`);
  }
});

test('a page that does not say what it holds is never told that there is no reminder', async () => {
  for (const text of ['cancel that reminder', '取消提醒']) {
    const { b } = await held(['mum']);
    const wrote = await typed(b, text, { knows: false });
    assert.doesNotMatch(wrote, /There is no reminder|没有提醒/, text);
    assert.deepEqual(state(b).timers, [], `${text}: ${wrote}`);
  }
});
