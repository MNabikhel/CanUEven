import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { watched, KEY } from './fixtures/watch.mjs';

const on = (dir) => { fs.mkdirSync(path.join(dir, 'kept', 'memory'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'memory', 'settings.json'), '{"on":true}'); };
const disk = (w) => { const d = path.join(w.dir, 'kept', 'memory'); return fs.readdirSync(d).filter((f) => f.startsWith('lines')).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join(''); };
const J = { headers: { 'content-type': 'application/json' } };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

test('Mind Reader: what the friend says to the glasses is not written down', async (t) => {
  const w = await watched(t, { before: on });
  let v = (await w.post('do/app-open', { id: 'mind-reader', lang: 'en' }, J)).json.view;
  const tap = async () => { await sleep(700); v = (await w.post('do/app-touch', { s: v.id, what: 'tap', n: v.n, seen: 2000 }, J)).json; };
  await tap();                       // picks "Any Birthday": the screen says "Tap: ready, they speak now"
  assert.match(v.lines.join('\n'), /they speak now/);
  await tap();                       // the friend speaks
  assert.ok(v.hear, `no microphone: ${JSON.stringify(v)}`);
  await w.post('do/app-sound', { s: v.id, hear: v.hear, words: 'My birthday is the 12th of March 1988' }, J);
  await sleep(300);
  assert.doesNotMatch(disk(w), /12th of March 1988/, "the friend's birthday was written into the wearer's memory");
});

test('"... and make a note that ...": the note is not written to the memory and never reaches a model', async (t) => {
  const w = await watched(t, { before: on });
  await w.ask('Please set a timer for five minutes and make a note that my mum takes warfarin');
  const written = disk(w);
  await w.ask('What medicine does my mum take?');
  assert.deepEqual({ written: /warfarin/.test(written), givenToTheModel: w.model.got('warfarin') }, { written: false, givenToTheModel: false });
});

test('"Forget that" after an answer was stopped does not delete an older, unrelated sentence', async (t) => {
  const w = await watched(t, { before: on, answer: async (q) => { if (/flight/.test(q)) await sleep(1500); return 'Fine.'; } });
  await w.ask('My sister Anna lives in Lisbon');
  await new Promise((resolve) => {   // asked, then stopped with a tap before the answer came
    const r = http.request({ host: '127.0.0.1', port: w.port, method: 'POST', path: `/k/${KEY}/ask-text`, headers: { Host: `192.168.1.20:${w.port}` } }, () => {});
    r.on('error', () => {}); r.end(JSON.stringify({ text: 'How long is the flight to Rome?' }));
    setTimeout(() => { r.destroy(); resolve(); }, 500);
  });
  await sleep(1800);
  const said = await w.ask('Forget that');
  assert.match(disk(w), /Anna lives in Lisbon/, `an older sentence was deleted: ${said.reply}`);
});
