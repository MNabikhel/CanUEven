// "take it off" takes back only minutes just added to the timer that is meant; and reminders typed in the computer's
// chat: "Do this" removes what the card names, and a page that runs none offers nothing of another day.
import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';
import { fakePage } from './fixtures/dom.mjs';
import { startChat } from '../panel/chat.js';
import { makeConfirm } from '../panel/chat-page.js';
import { makeTools } from '../glasses/index.js';

const nap = (ms) => new Promise((r) => { setTimeout(r, ms); });
let g, page, body, was, real, open = 0;                                   // open: requests to the computer that are not answered to the end
/** Until everything asked of the computer is answered, and the page has drawn it. */
async function quiet() { for (let still = 0, i = 0; still < 3; i++) { assert.ok(i < 6000, 'the computer answers'); await nap(5); still = open ? 0 : still + 1; } }
let clock, later = 0;                                                      // later: so many ms the clock of this page is ahead
let ahead = 0;                                                             // so many ms the clock of the glasses is ahead: moved on where a person would wait
before(async () => {
  g = await together();
  was = { document: globalThis.document, fetch: globalThis.fetch }; real = was.fetch; page = fakePage(); body = page.createElement('body');
  Object.assign(page, { body, head: page.createElement('head'), querySelector: (s) => body.querySelector(s), addEventListener() {}, removeEventListener() {} });
  globalThis.document = page;
  globalThis.fetch = async (route, init = {}) => {
    open++;
    try {
      const res = await real(new URL(route, `${g.base}/k/${g.key}/`), { ...init, headers: { ...init.headers, Origin: g.base } }), over = () => { open--; };
      res.clone().arrayBuffer().then(over, over); return res;
    } catch (e) { open--; throw e; }
  };
  const now = Date.now.bind(Date); clock = mock.method(Date, 'now', () => now() + later);
});
after(async () => { clock.mock.restore(); Object.assign(globalThis, was); await g.close(); });

const post = (name, b) => g.call(name, b ?? {});
const glasses = () => makeTools({ now: () => Date.now() + ahead, draw() {}, get: async () => ({}), post: (name, b) => g.call(`do/${name}`, b ?? {}), ask: async () => ({}) });
async function spoken(tools, ...said) {
  let got;
  for (const text of said) {
    tools.away();
    got = await g.call('ask-text', { text }, { 'X-Tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') });
    for (const x of got.also ?? []) tools.behind(structuredClone(x.tool));
    if (got.tool) tools.take(structuredClone(got.tool));
    ahead += 1100; await nap(20);                                          // a tool that has just opened takes no touch at once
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
function window_(tools, lang = 'en') {
  const host = page.createElement('div'); body.append(host);
  const held = async () => ({ list: tools.list, timers: tools.timers, marks: tools.marks, around: { timers: tools.timers } });
  const chat = startChat({ host, go() {}, at: () => ({ screen: 'home' }), language: () => lang, tool: (x) => tools.take(x), held,
    confirm: makeConfirm({ post, language: () => lang, done: (entry) => tools.answeredElsewhere?.(entry) }) });
  const lines = async () => (await (await fetch('chat')).json()).lines;
  const shown = () => host.querySelector('.chat-big')?.textContent ?? '';
  return {
    chat, shown,
    async say(text) {
      await quiet();
      const before = (await lines()).at(-1)?.id, field = host.querySelector('input');
      field.value = text; field.say('input'); field.say('keydown', { key: 'Enter' });
      for (let i = 0; i < 1000; i++) {
        if ((await lines()).at(-1)?.id !== before) { await quiet(); return shown(); }
        await nap(10);
      }
      return assert.fail(`no answer to ${text}`);
    },
    async press(label) {
      const b = [...host.querySelectorAll('button')].find((x) => x.textContent === label);
      assert.ok(b, `no button ${label}: ${shown()}`);
      b.say('click');
      await quiet(); later += 600;                                       // an Enter right after a button is taken for a second press of it
      return shown();
    },
  };
}
const saved = async (tools) => { const got = await spoken(tools, 'show my reminders'); return got.reply; };
async function withOneForLater(tools) {
  await g.call('reset', {});
  await g.call('pc/kept-switch', { on: true });                        // reminders for another day are notes
  await spoken(tools, 'remind me on Friday at 9am to pay rent');
  ahead += 1600; await nap(20);
  tools.tap(); await quiet(); tools.close?.();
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

test('typed at the computer, every question has its button under it: a note is kept by a press, and deleted only under My things, a calendar or a list opens its place', async () => {
  const notes = async () => (await g.call('pc/kept')).items.map((i) => i.text);
  for (const [lang, say, note, yes, turnOn, keepIt, forget, open, asks] of [
    ['en', 'Remember that the car is on level three', 'The car is on level three', 'yes', 'Turn on and keep', 'Keep it', 'Forget that', 'Open', [['What is next in my calendar', 'connect.calendar'], ['what are my tasks today', 'connect.add']]],
    ['zh', '记住车在三楼', '车在三楼', '好的', '打开并保存', '保存', '忘掉这个', '打开', [['我今天有什么安排', 'connect.calendar'], ['我今天有哪些待办', 'connect.add']]],
  ]) {
    await g.call('reset', {}); await g.call('pc/kept-switch', { on: false });
    for (const id of (await g.call('pc/kept')).items.map((i) => i.id)) await g.call('pc/kept-delete', { id });
    const tools = glasses(), w = window_(tools, lang), last = async () => (await (await fetch('chat')).json()).lines.at(-1);
    try {
      await w.say(say); await w.say(yes); assert.deepEqual(await notes(), [], 'a typed yes keeps nothing');
      await w.press(turnOn); assert.deepEqual(await notes(), [note]);
      await w.say(forget); assert.equal((await last()).show?.place, 'things.notes', 'the note that was just kept'); assert.deepEqual(await notes(), [note]);
      for (const id of (await g.call('pc/kept')).items.map((i) => i.id)) await g.call('pc/kept-delete', { id });
      assert.doesNotMatch(await w.say(say), /tap|My things|轻点|我的内容/i); await w.say(yes); assert.deepEqual(await notes(), []);
      await w.press(keepIt); assert.deepEqual(await notes(), [note]);
      // the note's own words are not shown here, and nothing here deletes it: the line opens My things
      for (const text of [forget, yes]) {
        assert.doesNotMatch(await w.say(text), /level three|三楼|Only a tap|轻点/i, text); const line = await last();
        assert.doesNotMatch(JSON.stringify(line), /level three|三楼/, text); assert.equal(line.show?.place ?? line.open?.place, 'things.notes', text); assert.deepEqual(await notes(), [note], 'a typed yes deletes nothing');
      }
      for (const [text, place] of asks) { await w.say(text); assert.deepEqual((await last()).open, { place }, text); await w.press(open); }
    } finally { w.chat.close(); tools.away(); }
  }
  // named another way than the chat's own rules know: the same place, with the name
  const at = async (text) => { const res = await fetch('chat/say', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, language: 'en', at: { screen: 'home' } }) }); return JSON.parse((await res.text()).trim().split('\n').at(-1)).line.show; };
  for (const [text, place, values] of [['connect Linear', 'connect.add', { service: 'linear' }], ['connect Any.do', 'connect.add', { service: 'anydo' }], ['sync my outlook calendar', 'connect.calendar', { calendar: 'outlook' }], ['连接苹果日历', 'connect.calendar', { calendar: 'icloud' }], ['connect Todoist', 'connect.add', { service: 'todoist' }], ['set up my calendar', 'connect.calendar', undefined]]) {
    assert.deepEqual(await at(text), { place, ...(values ? { values } : {}) }, text);
  }
});
