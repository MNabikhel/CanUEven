// A second reading of the list orders: no thing said for a list is left out in silence, and no word that is no part
// of a thing goes on it. Said to toolRequest, and to the real server with the glasses' own list.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { toolRequest } from '../features/basics.mjs';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const items = (said) => toolRequest(said)?.items ?? null;
const each = (cases) => { for (const [said, want] of cases) assert.deepEqual(items(said), want, said); };

test('a thing that sounds like a remark is kept', () => {
  each([
    ['把铅笔和老师要求的本子加到清单上', ['铅笔', '老师要求的本子']],
    ['把小米说明书和电池加到清单上', ['小米说明书', '电池']],
    ['把小米说明书和米加到清单上', ['小米说明书', '米']],
    ['add batteries, mum said the big ones, to my list', ['batteries', 'mum said the big ones']],
    ['add milk and my sister said hot sauce to my list', ['milk', 'my sister said hot sauce']],
  ]);
});

test('a remark that names another thing of the list, or speaks of the list, is still no line', () => {
  each([
    ['妈妈说鸡蛋没了，鸡蛋加到清单上', ['鸡蛋']],
    ['爸爸说牛奶喝完了，牛奶加到购物清单', ['牛奶']],
    ['add milk and mum said we need milk to my list', ['milk']],
    ['add milk, mum said write it down, to my list', ['milk']],
  ]);
});

test('"all" and "too" are no part of the thing that ran out', () => {
  each([
    ['牛奶都没了，记到清单上', ['牛奶']],
    ['牛奶也都喝完了，记到清单上', ['牛奶']],
    ['牛奶全都喝完了，记到清单上', ['牛奶']],
    ['牛奶快都喝完了，记到清单上', ['牛奶']],
  ]);
});

test('and a thing with such a word in its name stays whole', () => {
  each([
    ['全麦面包没了，记到清单上', ['全麦面包']],
    ['全麦面包都吃完了，记到清单上', ['全麦面包']],
  ]);
});

test('what went off or was finished is the thing to add', () => {
  each([
    ["the milk's gone off, put it on the list", ['milk']],
    ['the milk has gone sour, add it to my shopping list', ['milk']],
    ['the milk and the bread have gone stale, put them on the list', ['milk', 'bread']],
    ['we finished the coffee, add it to the list', ['coffee']],
    ["we've used up all the eggs, put them on the list", ['eggs']],
  ]);
});

test('and what is not known to be a thing is left as it was', () => {
  assert.equal(toolRequest('we finished the report, add it to the list'), null);
  assert.deepEqual(items("the alarm's gone off, put it on the list"), ["alarm's gone off"]);
  assert.equal(toolRequest("the milk's not gone off, don't put it on the list"), null);
  assert.equal(toolRequest('did the milk go off, should I put it on the list'), null);
});

const kinds = [(await import('../glasses/list.js')).default];
let w;
const ends = [];
before(async () => { w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' }); });
after(async () => { for (const end of ends) await end(); });

/** Says one after the other; the lines of the list at the end, a ticked one with a star. */
async function lines(said) {
  let time = Date.now();
  const tools = makeTools({ draw() {}, kinds, now: () => time, get: async () => ({}), post: async (name, body) => (await w.post(`do/${name}`, body ?? {}, { headers: { 'Content-Type': 'application/json' } })).json });
  await w.post('reset', {});
  for (const text of said) {
    time += 1000;
    tools.away();
    const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    for (const a of got.also ?? []) tools.behind(structuredClone(a.tool));
    if (got.tool && got.tool.kind !== 'meant') tools.take(structuredClone(got.tool));
    await new Promise((r) => setTimeout(r, 20));
  }
  return (tools.list?.items ?? []).map((i) => `${i.text}${i.done ? ' *' : ''}`);
}

test('finishing the coffee adds it and ticks nothing', async () => {
  assert.deepEqual(await lines(['add milk to my shopping list', 'we finished the coffee, add it to the list']), ['milk', 'coffee']);
  assert.deepEqual(await lines(['add coffee to my shopping list', 'we finished the coffee, add it to the list']), ['coffee']);
});
