// Six things said by voice, repaired together: a saved reminder is cancelled, "undo that" names the line it takes,
// "add bread" with no list offers one, a note about a difference makes no list, eight tonight is eight, and a
// question about the list is answered from the list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
const JSON_BODY = { headers: { 'Content-Type': 'application/json' } };

async function world(t) {
  const w = await watched(t, { answer: 'MODEL' });
  await w.post('pc/kept-switch', { on: true, encryptedOnly: false }, { from: 'computer', ...JSON_BODY });
  return () => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    const say = async (text, tap) => {
      tools.away();
      const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (tap) await w.post('do/reminders-yes', { id: got.tool.id }, JSON_BODY);
      else if (got.tool && !['reminders', 'meant'].includes(got.tool.kind)) tools.take(got.tool);
      return got;
    };
    return { say, tools, lines: () => (tools.list?.items ?? []).map((i) => i.text) };
  };
}

test('a saved reminder is offered to be removed, also with a timed one for today, and two that fit are both named', async (t) => {
  const page = await world(t), { say, tools } = page();
  await say('remind me on Friday at nine to call mum', true);
  assert.equal((await say('cancel the reminder to call mum')).tool.do, 'cancel');
  await say('set a reminder for 9pm to take the rubbish out');
  assert.equal((await say('cancel the reminder to call mum')).tool.kind, 'reminders');
  assert.equal(tools.timers.length, 1);
  await say('remind me on Saturday at ten to call mum', true);
  assert.match((await say('cancel the reminder to call mum')).reply, /More than one[\s\S]*Friday[\s\S]*Saturday/);
});

test('"undo that" after a line was added names the line it takes', async (t) => {
  const page = await world(t), { say, lines } = page();
  await say('make a shopping list: eggs, milk');
  await say('add bred');
  assert.equal((await say('undo that')).reply, 'Taken off: bred.');
  assert.deepEqual(lines(), ['eggs', 'milk']);
  await say('tick off milk');
  await say('add milk');
  assert.doesNotMatch((await say('undo that')).reply, /Taken off/);
});

test('"add bread" goes to the list; with none, starting one is offered by a tap', async (t) => {
  const page = await world(t), a = page();
  assert.equal((await a.say('add bread')).tool.offers[0].say, 'make a shopping list: bread');
  assert.equal((await page().say('add fractions')).tool?.offers?.some((o) => /fractions/.test(o.say)) ?? false, false);
  await a.say('make a shopping list: eggs');
  await a.say('what is the capital of France');
  await a.say('add bread');
  assert.deepEqual(a.lines(), ['eggs', 'bread']);
});

test('a note about a difference makes no list', async (t) => {
  const page = await world(t);
  for (const said of ['note the difference between affect and effect', 'oh note the difference between affect and effect', 'write down the difference between a and b', 'can you note the differences between cats and dogs']) {
    const { say, tools } = page();
    await say(said);
    assert.deepEqual((tools.list?.items ?? []), [], said);
  }
});

test('"Remind me at eight tonight" says eight and rings at eight', async (t) => {
  const page = await world(t), { say } = page();
  const got = await say('Remind me at eight tonight');
  assert.match(got.reply, /^20:00/);
  assert.equal(new Date(got.tool.at).toISOString().slice(11, 19), '20:00:00');
});

test('a question about the list is answered from the list', async (t) => {
  const page = await world(t), a = page();
  assert.equal((await a.say('did you add bread to the list')).reply, 'There is no list yet.');
  await a.say('make a shopping list: eggs, milk');
  assert.match((await a.say('did you add bread to the list')).reply, /^No, bread is not on/);
  assert.match((await a.say('did you add milk to the list')).reply, /^Yes: milk is on/);
  for (const said of ['did you add me to the guest list', 'did you add that', 'what did you write', 'did you add anything to the list']) assert.equal((await a.say(said)).reply.includes('Shopping list'), false, said);
  assert.match((await a.say('have you read me the handover list')).reply, /eggs, milk/);
});
