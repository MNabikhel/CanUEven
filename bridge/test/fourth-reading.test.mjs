// "take it off" takes back only minutes just added to the timer that is meant; and reminders typed in the computer's
// chat: "Do this" removes what the card names, and a page that runs none offers nothing of another day.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';
import { fakePage } from './fixtures/dom.mjs';
import { startChat } from '../panel/chat.js';
import { makeConfirm } from '../panel/chat-page.js';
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

const post = (name, b) => g.call(name, b ?? {});
const glasses = () => makeTools({ draw() {}, get: async () => ({}), post: (name, b) => g.call(`do/${name}`, b ?? {}), ask: async () => ({}) });
async function spoken(tools, ...said) {
  let got;
  for (const text of said) {
    tools.away();
    got = await g.call('ask-text', { text }, { 'X-Tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') });
    for (const x of got.also ?? []) tools.behind(structuredClone(x.tool));
    if (got.tool) tools.take(structuredClone(got.tool));
    await nap(1100);                                                       // a tool that has just opened takes no touch at once
  }
  return got;
}
const names = (tools) => tools.timers.map((t) => t.label || String(t.seconds)).sort();
const left = (tools) => Math.max(0, ...tools.timers.map((t) => t.left));

test('"take it off" with the list or the stopwatch showing leaves the kitchen timer', async () => {
  for (const show of [['add milk to my shopping list'], ['start a stopwatch']]) {
    for (const change of ['add two minutes to the stew timer', 'take two minutes off the stew timer']) {
      await g.call('reset', {});
      const tools = glasses();
      await spoken(tools, 'timer 20 minutes for the stew', change, ...show);
      const before = left(tools), got = await spoken(tools, 'take it off');
      assert.deepEqual(names(tools), ['stew'], `${change}, ${show}: ${got.reply}`);
      assert.ok(Math.abs(left(tools) - before) < 10, `${change}, ${show}: ${before} -> ${left(tools)} ${got.reply}`);
    }
  }
});

test('"take it off" after time was taken off does not add it back; after time was added it still takes that back', async () => {
  for (const [change, about] of [['take two minutes off the stew timer', 18 * 60], ['two more minutes on the stew', 20 * 60]]) {
    await g.call('reset', {});
    const tools = glasses();
    await spoken(tools, 'timer 20 minutes for the stew', change);
    const got = await spoken(tools, 'no, take it off again');
    assert.deepEqual(names(tools), ['stew'], `${change}: ${got.reply}`);
    assert.ok(left(tools) > about - 30 && left(tools) <= about, `${change}: ${left(tools)} ${got.reply}`);
  }
});

/** A window of the computer's app, wired as panel/chat-page.js wires it. */
function window_(tools) {
  const host = page.createElement('div'); body.append(host);
  const held = async () => ({ list: tools.list, timers: tools.timers, marks: tools.marks, around: { timers: tools.timers } });
  const chat = startChat({ host, go() {}, at: () => ({ screen: 'home' }), language: () => 'en', tool: (x) => tools.take(x), held,
    confirm: makeConfirm({ post, language: () => 'en', done: (entry) => tools.answeredElsewhere?.(entry) }) });
  const lines = async () => (await (await fetch('chat')).json()).lines;
  const shown = () => host.querySelector('.chat-big')?.textContent ?? '';
  return {
    chat, shown,
    async say(text) {
      await nap(50);
      const before = (await lines()).at(-1)?.id, field = host.querySelector('input');
      field.value = text; field.say('input'); field.say('keydown', { key: 'Enter' });
      for (let i = 0; i < 1000; i++) {
        if ((await lines()).at(-1)?.id !== before) { await nap(150); return shown(); }
        await nap(10);
      }
      return assert.fail(`no answer to ${text}`);
    },
    async press(label) {
      const b = [...host.querySelectorAll('button')].find((x) => x.textContent === label);
      assert.ok(b, `no button ${label}: ${shown()}`);
      b.say('click');
      await nap(600);
      return shown();
    },
  };
}
const saved = async (tools) => { const got = await spoken(tools, 'show my reminders'); return got.reply; };
async function withOneForLater(tools) {
  await g.call('reset', {});
  await g.call('pc/kept-switch', { on: true });                        // reminders for another day are notes
  await spoken(tools, 'remind me on Friday at 9am to pay rent');
  await nap(1600);
  tools.tap(); await nap(500); tools.close?.();
}

test('"cancel all reminders" typed, then "Do this": the one that runs on the page goes too, and its question closes', async () => {
  const tools = glasses();
  await withOneForLater(tools);
  assert.match(await saved(tools), /pay rent/i);
  await spoken(tools, 'remind me in 20 minutes to call mum');
  const w = window_(tools);
  try {
    await w.say('cancel all reminders');
    assert.match(await w.press('Do this'), /^Done/);
    assert.deepEqual(names(tools), [], 'the running one is gone');
    assert.notEqual(tools.open, 'reminders', 'the same question does not stay on the drawn glasses');
    assert.doesNotMatch(await saved(tools), /pay rent/i);
  } finally { w.chat.close(); }
});

test('"cancel that reminder" typed where none runs: nothing of another day is offered', async () => {
  for (const extra of [[], ['timer 20 minutes for the stew']]) {
    const tools = glasses();
    await withOneForLater(tools);
    if (extra.length) await spoken(tools, ...extra);
    const w = window_(tools);
    try {
      const got = await w.say('cancel that reminder');
      assert.match(got, /^None on this page\./, `${extra}: ${got}`);
      assert.deepEqual(names(tools), extra.length ? ['stew'] : [], got);
      assert.match(await saved(tools), /pay rent/i);
    } finally { w.chat.close(); }
  }
});

test('"cancel that reminder" with a question behind it prints no empty name', async () => {
  for (const extra of [[], ['timer 20 minutes for the stew']]) {
    const tools = glasses();
    await withOneForLater(tools);
    if (extra.length) await spoken(tools, ...extra);
    const w = window_(tools);
    try {
      const got = await w.say('cancel that reminder. what did she say?');
      assert.doesNotMatch(got, /[“"]\s*[”"]|「\s*」/, got);
      assert.deepEqual(names(tools), extra.length ? ['stew'] : [], got);
    } finally { w.chat.close(); }
  }
});
