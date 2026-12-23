// "What the assistant may use", with every switch off: all features and all apps, by way of the phone and of the computer's
// chat. Nothing is done, shown or kept, and the switched-off wish is said. The real bridge runs (fixtures/watch.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched, filesUnder } from './fixtures/watch.mjs';
import { lookAgain } from './helpers.mjs';

const PC = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const PHONE = { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } };
const OFF = /Switched off for the assistant: |对助手[是已]?关闭|對助手[是已]?關閉|switched off/i;
const SECRET = /Quastelhof|Mondfalter|Hagelzucker|Corner Caf/;
const INCLUDED = new URL('../glassapps/included/', import.meta.url);

/** What every app of the box is called, and the sentences it listens for, as written in its about.json. */
const appSentences = fs.readdirSync(INCLUDED).flatMap((id) => {
  const about = JSON.parse(fs.readFileSync(new URL(`${id}/about.json`, INCLUDED), 'utf8'));
  return [`open ${about.name}`, `delete the app ${about.name}`];
});
const ORDERS = [
  'set a timer for five minutes', 'five minute timer', 'remind me at three to call home', 'start a focus session', 'breathe with me', 'show my timers',
  'make a shopping list with milk and eggs', 'add milk to my list', 'jot milk down on my list', 'show my list', 'give me 5 minutes to stretch',
  'add eggs to my list and set a timer', 'add eggs to my list and set a timer for five minutes', 'set a timer for ten minutes and add milk to my list',
  'remember that my locker is 12', 'take a note that the door sticks', 'show my notes', 'where did I park', 'forget where I parked', 'delete all my notes',
  'in my papers, how long is the notice period', 'what is in my papers', 'what do I have about parking',
  'I just watered the plants', 'I watered the roses', 'when did I last water the plants?', 'I promised Bruno the report', 'what did I promise',
  'Brief me', 'Brief me on Priya', 'Brief me on my meeting with Priya', 'what is on my calendar tomorrow', 'add bread to my to-do list',
  '五分钟计时', '把牛奶加到清单里', '我停在哪里', '打开上次',
];
/** The sentences that must say that something is switched off. */
const SAYS = ['set a timer for five minutes', 'give me 5 minutes to stretch', 'jot milk down on my list', 'add eggs to my list and set a timer',
  'add eggs to my list and set a timer for five minutes', 'set a timer for ten minutes and add milk to my list', 'show my notes', 'what is in my papers',
  'I just watered the plants', 'I promised Bruno the report', 'what did I promise', 'Brief me on my meeting with Priya', 'open Last Time', '五分钟计时'];

test('everything switched off: no way in does, shows or keeps anything', async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  const ok = async (route, body) => assert.equal((await w.post(route, body, PC)).status, 200, route);
  await ok('pc/kept-switch', { on: true });
  await ok('pc/kept-save', { text: 'I parked at Quastelhof' });
  await ok('pc/papers-paste', { name: 'Lease', text: 'The notice period is Mondfalter.' });
  await ok('pc/connect-example', {});
  for (const r of (await w.get('pc/assistant-may', PC)).json.rows) await ok('pc/assistant-may', { id: r.id, on: false });
  const kept = () => lookAgain(() => Object.fromEntries(filesUnder(w.dir).filter((f) => /[\\/](?:kept|apps)[\\/]|remembered|papers/.test(f)).map((f) => [f, fs.readFileSync(f, 'utf8')])));
  const before = kept();
  const nothing = (q, got, reply) => {
    assert.ok(!SECRET.test(JSON.stringify(got).replace(q, '')), `${q}: ${JSON.stringify(got)}`);
    const tool = got.tool;
    if (tool) assert.ok((tool.kind === 'brief' && !tool.items.length) || (tool.kind === 'did' && !tool.also?.length && !tool.undo && !tool.next?.length && !tool.open), `${q}: ${JSON.stringify(tool)}`);
    assert.equal(got.also, undefined, q);
    if (SAYS.includes(q)) assert.match(`${reply} ${JSON.stringify(tool ?? '')}`, OFF, `${q}: ${reply}`);
  };
  for (const q of [...ORDERS, ...appSentences]) {
    const got = await w.ask(q, PHONE);
    nothing(q, got, got.reply);
  }
  for (const q of ORDERS) {
    const res = await w.post('chat/say', { text: q, language: 'en' }, { from: 'computer', headers: { ...PC.headers, Origin: `http://localhost:${w.port}` } });
    assert.equal(res.status, 200, `${q}: ${res.text}`);
    const line = JSON.parse(res.text.trim().split('\n').at(-1)).line;
    assert.ok(!SECRET.test(JSON.stringify({ ...line, said: '' }).replaceAll(q, '')), `chat, ${q}: ${res.text}`);
    assert.ok(!['timer', 'list', 'app', 'kept'].includes(line.tool?.kind), `chat, ${q}: ${res.text}`);
    if (SAYS.includes(q)) assert.match(`${line.text} ${JSON.stringify(line.tool ?? '')}`, OFF, `chat, ${q}: ${res.text}`);
  }
  assert.deepEqual(kept(), before, 'something was written or taken away');
  // what runs or rings can still be stopped
  assert.equal((await w.ask('stop the timer', PHONE)).tool?.do, 'stop');
});
