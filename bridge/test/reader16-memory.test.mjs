import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

const J = { 'content-type': 'application/json' };
const pc = { from: 'computer', headers: J };
const lines = async (w) => (await w.get('pc/memory', pc)).json.lines.map((l) => l.said);
async function on(t, opts) {
  const w = await watched(t, opts);
  await w.post('pc/memory-switch', { on: true }, pc);
  return w;
}

test('"forget that" typed in the computer chat after a chat sentence: the older glasses line stays', async (t) => {
  const w = await on(t);
  const page = { ...pc, headers: { ...J, Origin: `http://localhost:${w.port}` } };
  const say = (text) => w.post('chat/say', { text, language: 'en' }, page);
  await w.ask('My boat is called Quokkazor');
  await say('Tell me about penguins');
  const got = await say('Forget that');
  assert.deepEqual(await lines(w), ['My boat is called Quokkazor'], got.text.slice(0, 600));
});

for (const failing of ['Translate good morning into French', 'Make me a quiz about penguins', 'Give me the steps for making pancakes', 'Tell me about penguins']) {
  test(`"forget that" after a sentence that failed (${failing}): the older line stays`, async (t) => {
    const w = await on(t);
    await w.ask('My boat is called Quokkazor');
    w.model.close();
    const failed = await w.ask(failing);
    const got = await w.ask('Forget that');
    assert.deepEqual(await lines(w), ['My boat is called Quokkazor'], `${JSON.stringify(failed)} / ${JSON.stringify(got)}`);
  });
}

// The marker day with the ways in it lacks. These are expected to hold.
import fs from 'node:fs';
import { filesUnder } from './fixtures/watch.mjs';
const WORD = 'Quokkazor';
async function longDay(t) {
  const w = await on(t, { heard: `In the shed there is a ${WORD}`, answer: (q) => (q.includes('weather') ? 'It is dry.' : `About your ${WORD}: yes.`) });
  const page = { ...pc, headers: { ...J, Origin: `http://localhost:${w.port}` } };
  for (const s of [`Remind me on Friday at 3 to feed the ${WORD}`, `Brief me on ${WORD}`, `Set a ten minute ${WORD} timer`, `My boat is called Quokkazot`, `No, I said my boat is called ${WORD}`,
    `我的船叫${WORD}`, `我说过什么关于${WORD}的话`, `What did I say about ${WORD}?`, 'Put that on my computer', `Write a reply to Priya: the ${WORD} is mine`, `Shorter`, `No, I said the ${WORD} is hers`,
    `How do I say my ${WORD} is lost in French?`, `Tell me about my ${WORD}`, 'Keep that shorter', 'Put that on my computer']) await w.ask(s);
  await w.listen();
  await w.post('chat/say', { text: `What did I say about ${WORD}?`, language: 'en' }, page);
  return w;
}
async function gone(w) {
  assert.deepEqual(filesUnder(w.dir).filter((f) => fs.readFileSync(f, 'utf8').includes(WORD)), []);
  for (const [m, r] of [['get', 'pc/memory'], ['post', 'pc/desk'], ['get', 'chat'], ['get', 'health'], ['get', 'do/reminders-due'], ['get', 'do/app-reminders'], ['get', 'do/connect-state']]) {
    const got = m === 'get' ? await w.get(r, r.startsWith('do/') ? {} : pc) : await w.post(r, {}, pc);
    assert.ok(!got.text.includes(WORD), `${r}: ${got.text.slice(0, 400)}`);
  }
  const before = w.model.asked.length;
  for (const s of ['What is the weather like?', 'Say that again, shorter', 'What do you remember?', 'Put that on my computer']) await w.ask(s);
  assert.ok(!JSON.stringify(w.model.asked.slice(before)).includes(WORD), 'still sent to the model');
}
test('held: the longer day, then "delete my memory" on My things', async (t) => {
  const w = await longDay(t);
  assert.ok((await lines(w)).join().includes(WORD));
  await w.post('pc/memory-delete', { all: true }, pc);
  await gone(w);
});
test('held: the longer day, then each line deleted one by one', async (t) => {
  const w = await longDay(t);
  for (let i = 0; i < 40; i++) {
    const l = (await w.get('pc/memory', pc)).json.lines.find((x) => `${x.said} ${x.answer}`.includes(WORD));
    if (!l) break;
    await w.post('pc/memory-delete', { id: l.id }, pc);
  }
  await gone(w);
});
test('held: the longer day, then "forget what I said about" with the tap', async (t) => {
  const w = await longDay(t);
  const got = await w.ask(`Forget what I said about ${WORD}`);
  assert.equal(got.tool?.do, 'forget', JSON.stringify(got));
  const tap = await w.post('do/kept-forget', { id: got.tool.items[0].id }, { headers: J });
  assert.ok(tap.json?.ok, tap.text);
  await gone(w);
});
