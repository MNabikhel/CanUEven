// "undo" typed into the chat on the computer, with two windows open: the real page (panel/chat.js, on stand-in elements),
// the real glasses code of each window, and the real program. It takes back only what that window itself carried out for
// the sentence just before; when in doubt, nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';
import { fakePage } from './fixtures/dom.mjs';
import { startChat } from '../panel/chat.js';
import { makeTools } from '../glasses/index.js';

const nap = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function windows(t) {
  const g = await together();
  const was = { document: globalThis.document, fetch: globalThis.fetch }, real = was.fetch, page = fakePage();
  const body = page.createElement('body');
  Object.assign(page, { body, head: page.createElement('head'), querySelector: (s) => body.querySelector(s), addEventListener() {}, removeEventListener() {} });
  globalThis.document = page;
  globalThis.fetch = (route, init = {}) => real(new URL(route, `${g.base}/k/${g.key}/`), { ...init, headers: { ...init.headers, Origin: g.base } });
  const lines = async () => (await (await fetch('chat')).json()).lines;
  const made = [];
  t.after(async () => { for (const w of made) w.chat.close(); Object.assign(globalThis, was); await g.close(); });
  /** A window of the computer's app: its own screen, its own glasses code. */
  const open = async () => {
    const host = page.createElement('div'); body.append(host);
    const tools = makeTools({ draw() {}, get: async () => ({}), post: async () => ({}), ask: async () => ({}) });
    const held = async () => ({ list: tools.list, timers: tools.timers, around: tools.list ? { list: tools.list } : {}, marks: tools.marks });
    const chat = startChat({ host, go() {}, at: () => ({ screen: 'home' }), language: () => 'en', tool: (x) => tools.take(x), held });
    const w = {
      chat, tools,
      timers: () => tools.timers.map((x) => x.label).sort(),
      items: () => (tools.list?.items ?? []).map((x) => x.text),
      async say(text) {
        const before = (await lines()).at(-1)?.id, field = host.querySelector('input');
        field.value = text; field.say('input'); field.say('keydown', { key: 'Enter' });
        for (let i = 0; i < 1000; i++) {
          const all = await lines(), last = all.at(-1);
          if (!all.length && before) { await nap(150); return { line: { text: '' }, shown: '' }; }
          if (last && last.id !== before) { await nap(150); return { line: last, shown: host.querySelector('.chat-big')?.textContent ?? '' }; }
          await nap(10);
        }
        assert.fail(`no answer to ${text}`);
      },
    };
    made.push(w);
    await nap(100);
    return w;
  };
  return { open };
}
const refused = (got) => { assert.equal(got.line.tool, undefined, got.line.text); assert.match(got.line.text, /^Not taken back\./); };

test('"undo" after a timer sentence that changed nothing leaves the older timer running', async (t) => {
  const { open } = await windows(t), a = await open();
  await a.say('set a pasta timer for ten minutes');
  for (const nothing of ['add 5 minutes to the tea timer', 'pause the tea timer', 'stop the tea timer']) {
    await a.say(nothing);
    await a.say('undo');
    assert.deepEqual(a.timers(), ['pasta'], nothing);
  }
});

test('"undo" in one window does not take back its own older timer or list for a sentence said in another', async (t) => {
  const { open } = await windows(t), a = await open(), b = await open();
  await b.say('set a rice timer for twenty minutes');
  await a.say('set a pasta timer for ten minutes');
  refused(await b.say('undo'));
  assert.deepEqual(b.timers(), ['rice']); assert.deepEqual(a.timers(), ['pasta']);
  await b.say('make a shopping list: milk');
  await a.say('make a shopping list: eggs');
  refused(await b.say('undo'));
  assert.deepEqual(b.items(), ['milk']);
});

test('an "undo" that brings back a timer or a list is not shown as "none on this page"', async (t) => {
  const { open } = await windows(t), a = await open();
  await a.say('set a pasta timer for ten minutes');
  await a.say('stop the pasta timer'); assert.deepEqual(a.timers(), []);
  let got = await a.say('undo');
  assert.deepEqual(a.timers(), ['pasta'], got.line.text); assert.doesNotMatch(got.shown, /none on this page/i);
  await a.say('make a shopping list: milk');
  await a.say('take milk off'); assert.deepEqual(a.items(), []);
  got = await a.say('undo');
  assert.deepEqual(a.items(), ['milk']); assert.doesNotMatch(got.shown, /none on this page/i);
});

test('"undo" does not take back what was changed by hand since', async (t) => {
  const { open } = await windows(t), a = await open();
  await a.say('make a shopping list: milk');
  await a.say('add bread');
  a.tools.tap();                                            // a line ticked on the drawn glasses
  refused(await a.say('undo'));
  assert.deepEqual(a.items(), ['milk', 'bread']);
  assert.ok(a.tools.list.items.some((x) => x.done), 'the tick stays');
  await a.say('set a pasta timer for ten minutes');
  a.tools.tap();                                            // paused by hand
  refused(await a.say('undo'));
  assert.deepEqual(a.timers(), ['pasta']);
});

test('"undo" for a sentence that did two things is for the window that carried them out', async (t) => {
  const { open } = await windows(t), a = await open(), b = await open();
  const card = await a.say('set an egg timer for five minutes and make a shopping list: milk');
  assert.equal(card.line.tool?.kind, 'did', card.line.text);
  refused(await b.say('undo'));
  refused(await (await open()).say('undo'));                // loaded again
  assert.deepEqual(a.timers(), ['egg']); assert.deepEqual(a.items(), ['milk']);
  assert.equal((await a.say('undo')).line.tool?.do, 'undone');
  assert.deepEqual(a.timers(), []);
});

test('"undo" in odd places: after a question, after two orders, in a window opened again, after "forget everything"', async (t) => {
  const { open } = await windows(t), a = await open();
  await a.say('set a pasta timer for ten minutes');
  await a.say('why are bananas good for you');
  refused(await a.say('undo'));
  assert.deepEqual(a.timers(), ['pasta']);
  await a.say('set an egg timer for five minutes and make a shopping list: milk');
  await a.say('undo');
  assert.ok(a.timers().includes('pasta'), 'the older timer stays');
  await a.say('set a rice timer for twenty minutes');
  const again = await open();                               // the page is loaded again: it holds nothing
  refused(await again.say('undo'));
  await a.say('set a tea timer for three minutes');
  await a.say('forget everything');
  const got = await a.say('undo');
  assert.notEqual(got.line.tool?.do, 'undo', got.line.text);
});
