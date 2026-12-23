// A marker word goes in through every way in; then it is deleted; then it is looked for everywhere: in every file of
// the data folder, in every answer a screen or the phone can fetch, and in everything the model is asked afterwards.
// Nothing here puts it anywhere on purpose except texts for the computer, which the deletion takes too. (A note, a
// list, a reminder that was tapped, an app: those a person made on purpose, and they stay until removed where they are.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { watched, filesUnder } from './fixtures/watch.mjs';

const WORD = 'Quokkazor';
const J = { 'content-type': 'application/json' };
const pc = { from: 'computer', headers: J };

async function day(t) {
  const w = await watched(t, { heard: `My aunt keeps a ${WORD} in the shed`, answer: (q) => (q.includes('weather') ? 'It is dry.' : `About your ${WORD}: yes.`) });
  await w.post('pc/memory-switch', { on: true }, pc);
  const page = { ...pc, headers: { ...J, Origin: `http://localhost:${w.port}` } };
  await w.ask(`My boat is called ${WORD}`);
  await w.listen();
  await w.ask(`What did I say about ${WORD}?`);
  await w.ask('Put that on my computer');
  await w.ask(`Where is my ${WORD} now?`);
  await w.ask(`Write a reply to Priya: the ${WORD} is mine`);
  await w.ask(`Put on my computer: feed the ${WORD}`);
  await w.ask('Put that on my computer');
  await w.ask(`Make me an app that counts my ${WORD}s`);
  await w.post('chat/say', { text: `Tell me about my ${WORD}`, language: 'en' }, page);
  return w;
}
const SCREENS = [
  ['get', 'pc/memory'], ['get', 'pc/kept'], ['post', 'pc/desk'], ['get', 'chat'], ['get', 'health'], ['get', 'pc/own-apps'], ['get', 'pc/glassapps'],
  ['get', 'pc/words'], ['get', 'pc/cards'], ['get', 'pc/papers'], ['get', 'do/reminders-due'], ['get', 'do/app-reminders'], ['get', 'do/builder-news'], ['get', 'do/connect-state'],
];
async function nowhere(w, how) {
  const held = filesUnder(w.dir).filter((f) => fs.readFileSync(f, 'utf8').includes(WORD));
  assert.deepEqual(held, [], `${how}: still in a file`);
  for (const [way, route] of SCREENS) {
    const got = way === 'get' ? await w.get(route, route.startsWith('do/') ? {} : pc) : await w.post(route, {}, pc);
    // an exception, on purpose: the app that was asked for is listed under Apps with its wish, until removed there
    if (route === 'pc/own-apps') got.text = JSON.stringify({ ...got.json, jobs: [] });
    assert.ok(!got.text.includes(WORD), `${how}: still shown by ${route}: ${got.text.slice(Math.max(0, got.text.indexOf(WORD) - 200), got.text.indexOf(WORD) + 100)}`);
  }
  const before = w.model.asked.length;
  await w.ask('What is the weather like?');
  await w.ask('Say that again, shorter');
  await w.ask('What do you remember?');
  await w.post('chat/say', { text: 'What is the weather like?', language: 'en' }, { ...pc, headers: { ...J, Origin: `http://localhost:${w.port}` } });
  assert.ok(!JSON.stringify(w.model.asked.slice(before)).includes(WORD), `${how}: still sent to the model`);
}

test('the marker was really held: the day puts it into the memory and onto the computer', async (t) => {
  const w = await day(t);
  assert.ok((await w.get('pc/memory', pc)).text.includes(WORD));
  assert.ok((await w.post('pc/desk', {}, pc)).text.includes(WORD));
});

test('"delete my memory" on My things: the word is nowhere', async (t) => {
  const w = await day(t);
  await w.post('pc/memory-delete', { all: true }, pc);
  await nowhere(w, 'delete everything');
});

test('the lines with the word deleted one by one: the word is nowhere', async (t) => {
  const w = await day(t);
  for (let i = 0; i < 30; i++) {
    const line = (await w.get('pc/memory', pc)).json.lines.find((l) => `${l.said} ${l.answer}`.includes(WORD));
    if (!line) break;
    await w.post('pc/memory-delete', { id: line.id }, pc);
  }
  await nowhere(w, 'line by line');
});

test('"forget that" right after one sentence: its word is nowhere', async (t) => {
  const w = await watched(t, { answer: (q) => (q.includes(WORD) ? `About your ${WORD}: yes.` : 'Four.') });
  await w.post('pc/memory-switch', { on: true }, pc);
  await w.ask(`My boat is called ${WORD}`);
  await w.ask('Forget that');
  await nowhere(w, 'forget that');
});
