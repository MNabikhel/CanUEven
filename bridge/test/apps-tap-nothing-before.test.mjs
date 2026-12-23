// With the apps switch on, a sentence that names one of your apps sends a company nothing at all before the tap: not the
// question, and not a menu to choose from. Watched from outside. All words and apps here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { watched, fakeModel, cloud } from './fixtures/watch.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { appsNamed } from '../assistant/sight.mjs';
import fs from 'node:fs';
import os from 'node:os';

const CODE = "app({ start(g) { g.show('x'); }, said(g, words, found) { g.save('last', found.text); g.show('noted'); } });";
const JSONED = { 'Content-Type': 'application/json' };
const NAMES = ['Packing List', 'Shopping List', 'Timer', 'Wine Cellar', 'Café Log', 'Push-ups', 'The Very Long Name Of My Garden', '行李清单'];
const make = (dir) => { const s = makeGlassStore(path.join(dir, 'apps')); for (const n of NAMES) { const id = s.save('', { name: n, stays: false }, CODE); s.keep(id, { a: 'Quastelhof' }); } };
const ASKED = ['What is in my Packing List app?', 'What did I put in my Packing List app', 'What is on my packing list app?', 'What are my Packing List apps holding?', 'What is in my Shopping List app?',
  'What is in my Timer app?', 'What is in my app Wine Cellar?', 'What is in the Wine Cellar application?', 'Does my app called Wine Cellar have a red one?', 
  'What is in my cafe-log apps?', 'How many in my pushups application?', 'What is in my The Very Long Name Of My Garden app?', 'Draw my Wine Cellar app', 'Make flash cards from my Wine Cellar app',
  'Quiz me on my Wine Cellar app', 'Translate my Wine Cellar app into French', 'How do I serve wine step by step, using my Wine Cellar app',
  '我的行李清单应用里有什么？', '行李清单应用程序里有什么？'];

test('a sentence that names an app: nothing at all leaves, typed, spoken and in the chat', async (t) => {
  const far = await fakeModel('Four.'); t.after(() => far.close());
  const w = await watched(t, { env: cloud(far), before: make });
  await w.post('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }, { from: 'computer', headers: JSONED });
  const ours = { from: 'computer', headers: { ...JSONED, Origin: `http://localhost:${w.port}` } };
  const wrong = [];
  for (const q of ASKED) {
    for (const [how, say] of [['phone', () => w.ask(q, { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } })], ['chat', () => w.post('chat/say', { text: q, language: 'en' }, ours)]]) {
      await w.post('reset');
      const at = far.asked.length;
      const got = await say();
      await new Promise((r) => setTimeout(r, 30));
      if (far.asked.length !== at) wrong.push(`${how}: ${q}`);
      // and the person is asked, not told that something broke
      if (!JSON.stringify(got.json ?? got.text ?? got).includes('OpenAI')) wrong.push(`${how}, not asked: ${q}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('a spoken sentence too', async (t) => {
  const far = await fakeModel('Four.'); t.after(() => far.close());
  const w = await watched(t, { env: cloud(far), before: make, heard: 'what is on my packing list app' });
  await w.post('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }, { from: 'computer', headers: JSONED });
  const got = await w.listen();
  assert.match(got.reply, /^Send what your Packing List app holds to OpenAI\?/);
  assert.equal(far.asked.length, 0);
});

test('the ways an app is named, and words that name none', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'named-'));
  try {
    const s = makeGlassStore(path.join(dir, 'apps'));
    for (const n of ['Water', 'Wine Cellar', 'Café Log', "Sam's Tools", '行李清单']) s.save('', { name: n, stays: false }, CODE);
    const ctx = { folder: path.join(dir, 'kept'), appsFolder: path.join(dir, 'apps') }, named = (q) => appsNamed(q, ctx).length;
    for (const q of ['my water app', 'the Water apps', 'the water application', 'the app Water', 'an app called water', 'my winecellar app', 'CAFE LOG APP', "Sam's Tools app", '行李清单app里有什么', '应用行李清单里有什么']) assert.equal(named(q), 1, q);
    for (const q of ['I drink water', 'How much water is in my body?', 'my water bottle leaks', 'a wine cellar is cold', 'Which app is best for water?', 'Is my wine-cellar full?', 'Does my Wine Cellar have a red one?', 'What is a cafe log?']) assert.equal(named(q), 0, q);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('an app with nothing saved: the question is answered as before, with a line that says nothing of the app went', async (t) => {
  const far = await fakeModel('Four.'), bare = await fakeModel('Four.'); t.after(() => { far.close(); bare.close(); });
  const apps = (dir) => { const s = makeGlassStore(path.join(dir, 'apps')); s.keep(s.save('', { name: 'Wine Cellar', stays: false }, CODE), { bottles: [] }); s.keep(s.save('', { name: 'Garden Log', stays: false }, CODE), { a: 'Quastelhof' }); s.save('', { name: '菜园记录', stays: false }, CODE); };
  const w = await watched(t, { env: cloud(far), before: apps, marks: ['Quastelhof'] }), none = await watched(t, { env: cloud(bare), before: apps });
  await w.post('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }, { from: 'computer', headers: JSONED });
  const q = 'Which wine from my Wine Cellar app goes with fish?';
  for (const [text, line] of [[q, '(Nothing from your Wine Cellar app was sent: it has nothing saved.)'], ['我的菜园记录应用里该浇什么？', '（没有发送“菜园记录”应用里的任何内容：它没有保存任何东西。）'], ['我的菜園記錄應用裡該澆什麼？', /菜园记录|菜園記錄/]]) {
    await w.post('reset'); await none.post('reset');
    const [a, b] = [far.asked.length, bare.asked.length];
    const got = await w.ask(text), was = await none.ask(text);
    assert.equal(got.sight, undefined);
    const [answer, last] = [got.reply.slice(0, got.reply.lastIndexOf('\n')), got.reply.slice(got.reply.lastIndexOf('\n') + 1)];
    assert.equal(answer, was.reply, text);
    if (typeof line === 'string') assert.equal(last, line); else assert.match(last, line);
    assert.equal(JSON.stringify(far.asked.slice(a)), JSON.stringify(bare.asked.slice(b)), `not what was sent before the switch: ${text}`);
  }
  const ours = { from: 'computer', headers: { ...JSONED, Origin: `http://localhost:${w.port}` } };
  const chat = (await w.post('chat/say', { text: q, language: 'en' }, ours)).text.trim().split('\n').map((l) => JSON.parse(l)).find((x) => x.t === 'line').line;
  assert.equal(chat.text, 'Four.\n(Nothing from your Wine Cellar app was sent: it has nothing saved.)');
  assert.equal(far.got('Quastelhof'), false);
});

test('the line for an app with nothing saved is in Traditional characters where those are chosen', async (t) => {
  const far = await fakeModel('好。'); t.after(() => far.close());
  const w = await watched(t, { env: { ...cloud(far), STT_CHINESE: 'traditional' }, before: (dir) => { makeGlassStore(path.join(dir, 'apps')).save('', { name: '菜园记录', stays: false }, CODE); } });
  await w.post('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }, { from: 'computer', headers: JSONED });
  assert.match((await w.ask('我的菜園記錄應用裡該澆什麼？')).reply, /\n（沒有發送「菜園記錄」應用裡的任何內容：它沒有保存任何東西。）$/);
});
