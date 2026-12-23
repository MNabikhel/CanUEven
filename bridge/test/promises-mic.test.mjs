// The promises of docs/security.md and README.md about the microphone, sound and pictures that no other check held:
// when the microphone goes off, how long sound is kept, and where sound, words and pictures may not go.
// The numbers are written out here on purpose: a limit that changes in the program has to change in the promise too.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { CAPTIONS, mic, runPage } from './page.mjs';
import { sound, watched, watchEnv } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';
import { shrinkPicture } from '../glasses/photo.js';
import { makeListening } from '../listening.mjs';
import photo from '../features/photo.mjs';

const settle = () => new Promise((r) => { setImmediate(r); });
const settled = async () => { for (let i = 0; i < 20; i++) await settle(); };

/** Sound in the form the glasses send it: loud enough to count as a voice, or silent. */
function piece(seconds, loud) {
  const v = new Int16Array(Math.round(16000 * seconds));
  if (loud) for (let i = 0; i < v.length; i++) v[i] = 6000 * Math.sin(i / 5);
  return new Uint8Array(v.buffer);
}
/** A tool on the glasses with a clock, a microphone and a computer of its own. */
function glasses(answer = () => ({}), get = async () => ({ ok: true })) {
  const g = { t: 1_000_000, on: false, drawn: [], posts: [] };
  g.tools = makeTools({
    now: () => g.t, draw: (s) => g.drawn.push(s), say: () => {}, home: () => {}, current: () => g.drawn.at(-1) ?? '', free: () => true,
    hear: async (gets) => { g.on = true; g.sound = gets; return true; }, deaf: () => { g.on = false; },
    get, post: async (route, body) => { g.posts.push({ route, body }); return answer(route, body); },
  });
  return g;
}

// ---- when the microphone goes off --------------------------------------------------------
test('a page that is closed or put away by the phone switches the microphone off, over a question and over captions', async () => {
  const question = await runPage({
    listenMs: 10000,
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      window.dispatchEvent({ type: 'pagehide' });
      await page.wait(100);
    },
  });
  assert.deepEqual(mic(question), [true, false]);
  const captions = await runPage({
    tool: CAPTIONS,
    steps: async (page) => {
      await page.until('ready', () => page.drawn().length > 0);
      window.askText('start captions'); await page.until('the question', () => page.drawn().at(-1)?.includes('Tap: start'));
      page.tap(); await page.until('on', () => page.calls('audioControl').some((c) => c.data.isOpen));
      await page.wait(100);
      window.dispatchEvent({ type: 'pagehide' });
      await page.wait(100);
    },
  });
  assert.deepEqual(mic(captions), [true, false]);
});

test('an app on the glasses listens for 30 seconds at most', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const view = (n, hear) => ({ id: 's', n, lines: ['Say a name'], asks: false, hear, reminders: [] });
  const g = glasses((route) => view(route === 'app-touch' ? 2 : 3, route === 'app-touch' ? 'h1' : ''), () => new Promise(() => {}));
  g.tools.take({ kind: 'app', do: 'run', lang: 'en', app: { id: 'a', name: 'A' }, view: view(1, '') });
  assert.equal(g.on, false, 'not before a touch');
  g.tools.tap(); await settled();
  assert.equal(g.on, true, 'it listens');
  t.mock.timers.tick(29000); assert.equal(g.on, true);
  t.mock.timers.tick(2000); assert.equal(g.on, false, 'off after 30 seconds');
});

test('a talk switches the microphone off after two hours, also while somebody goes on speaking', async () => {
  const g = glasses((route) => (route.startsWith('stage-hear') ? { text: 'welcome' } : {}));
  g.tools.take({ kind: 'stage', do: 'open', lang: 'en', talk: { id: 'a'.repeat(12), title: 'Monday', kind: 'points', minutes: 5, text: 'Welcome everyone' } });
  g.tools.tap(); await settled();
  assert.equal(g.on, true, 'it listens');
  const speakFor = async (minutes) => { for (let i = 0; i < minutes; i++) { g.t += 60000; if (g.on) g.sound(piece(0.5, true)); g.tools.tick(); await settle(); } };
  await speakFor(118); assert.equal(g.on, true, 'still on before the two hours are over');
  await speakFor(4); assert.equal(g.on, false);
});

test('captions switch the microphone off after five minutes without speech', async () => {
  const g = glasses();
  g.tools.take(CAPTIONS); g.tools.tap(); await settled();
  assert.equal(g.on, true, 'it listens');
  const quietFor = async (seconds) => { for (let i = 0; i < seconds; i++) { g.t += 1000; if (g.on) g.sound(piece(1, false)); g.tools.tick(); await settle(); } };
  await quietFor(290); assert.equal(g.on, true, 'still on before the five minutes are over');
  await quietFor(20); assert.equal(g.on, false);
});

// ---- sound on its way to the computer ----------------------------------------------------
test('a recording that the phone says no more about is forgotten after 20 seconds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const listening = makeListening({ hear: async () => null, most: 32000 * 31 });
  await listening.more('a'.repeat(24), 0, Buffer.alloc(3200));
  assert.equal(listening.size, 1);
  t.mock.timers.tick(19000); assert.equal(listening.size, 1);
  t.mock.timers.tick(2000); assert.equal(listening.size, 0);
});

// ---- sound, words and pictures on the computer -------------------------------------------
const JPEG = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 0x51), Buffer.from([0xff, 0xd9])]).toString('base64').replace(/=+$/, '')}`;

test('a spoken question turned into text here, and a picture, are written to no file', async (t) => {
  const hooks = new URL('./fixtures/fake-transformers-hook.mjs', import.meta.url).href;
  const w = await watched(t, { env: { STT_CMD: '', NODE_OPTIONS: `${watchEnv('').NODE_OPTIONS} --import=${hooks}` } });
  await w.listen();                                                       // the first one loads the speech model
  await settled();
  const before = w.writes().length;
  const heard = await w.listen();
  assert.ok(heard.heard, `the sound became words: ${JSON.stringify(heard)}`);
  const asJson = { headers: { 'Content-Type': 'application/json' } };
  const taken = await w.post('do/photo', { picture: JPEG, lang: 'en' }, asJson);
  assert.ok(taken.json?.id, `the picture was taken: ${taken.text}`);
  await w.get(`do/photo-read?id=${taken.json.id}&lang=en`);
  await w.ask('What does it say?');
  assert.ok(w.model.got(JPEG.slice(40, 120)), 'the picture reached the model on this computer');
  await w.post('do/photo-done', { id: taken.json.id }, asJson);
  assert.deepEqual(w.writes().slice(before).map((e) => e.file), []);
});

test('choosing another model forgets the picture', async (t) => {
  const w = await watched(t), asJson = { headers: { 'Content-Type': 'application/json' } }, here = { ...asJson, from: 'computer' };
  const held = async () => (await w.get('do/photo')).json?.id;
  const taken = await w.post('do/photo', { picture: JPEG, lang: 'en' }, asJson);
  assert.equal(await held(), taken.json.id, taken.text);
  const saved = await w.post('settings', { provider: 'lmstudio', model: 'made-up/other' }, here);
  assert.equal(saved.status, 200, saved.text);
  assert.ok(!(await held()), 'the picture is gone');
});

test('the words of a talk are compared and forgotten: no model gets them', async (t) => {
  // a speech server of one's own, on this computer: a speech program never gets the sound of a talk (promises-heard)
  const stt = http.createServer((req, res) => { req.resume().on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ text: 'welcome to Quastelhof' })); }); });
  await new Promise((r) => { stt.listen(0, '127.0.0.1', r); });
  t.after(() => { stt.closeAllConnections(); stt.close(); });
  const w = await watched(t, { marks: ['Quastelhof'], env: { STT_CMD: '', STT_URL: `http://127.0.0.1:${stt.address().port}/v1` } });
  const r = await w.post('do/stage-hear?lang=other', sound());
  assert.match(r.json?.text ?? '', /Quastelhof/, r.text);
  await new Promise((done) => { setTimeout(done, 300); });
  assert.deepEqual(w.model.asked, []);
  w.stays('Quastelhof', { model: false, also: [stt.address().port] });
});

test('no picture is taken for a model on the internet, also where one was allowed by hand', async () => {
  const cfg = { provider: { cloud: false, sees: async () => ({ can: true, model: 'made-up/model' }) }, llmUrl: 'https://llm.example.com/v1', languages: ['en'] };
  const ctx = { cfg, zh: false, lang: 'en', mark: '', features: [], talk: () => [], script: async (s) => s, stay: () => {}, write: async () => 'no' };
  const r = await photo.phone['POST photo'](ctx, { body: { picture: JPEG, lang: 'en' }, query: new URLSearchParams() });
  assert.ok(!r.id, JSON.stringify(r));
  assert.match(r.error, /only by a model on your own computer/);
  assert.ok(!(await photo.phone['GET photo'](ctx, { query: new URLSearchParams() })).id, 'none is held');
});

test('what a camera writes into a picture is not sent along: the picture is drawn again', async (t) => {
  const FROM_CAMERA = 'data:image/jpeg;base64,V2hlcmUgYW5kIHdoZW4=', DRAWN = 'data:image/jpeg;base64,ZHJhd24gYWdhaW4=';
  const had = { Image: globalThis.Image, document: globalThis.document, create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  t.after(() => { globalThis.Image = had.Image; globalThis.document = had.document; URL.createObjectURL = had.create; URL.revokeObjectURL = had.revoke; });
  globalThis.Image = class { naturalWidth = 640; naturalHeight = 480; async decode() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, drawImage() {} }), toDataURL: () => DRAWN }) };
  URL.createObjectURL = () => 'blob:made-up'; URL.revokeObjectURL = () => {};
  // a small JPEG, which needs no shrinking: the file itself must still not be what goes
  const file = { type: 'image/jpeg', size: 14, arrayBuffer: async () => Buffer.from(FROM_CAMERA.split(',')[1], 'base64') };
  assert.equal(await shrinkPicture(file), DRAWN);
});

// ---- the interpreter ---------------------------------------------------------------------
test('the interpreter asks again each time it is started, also when the language is chosen on the glasses', async () => {
  const them = { code: 'es', name: 'Spanish', own: 'Español', listening: 'Escuchando', intro: 'Hola', online: '', dark: false, note: '' };
  const g = glasses(() => ({})), asks = /sent to\nOpenAI over the internet/;
  const start = { kind: 'interpreter', do: 'start', mine: 'en', them, online: 'OpenAI', mark: '', lang: 'en' };
  g.tools.take(start); assert.match(g.drawn.at(-1), asks);
  g.tools.tap(); await settled(); assert.doesNotMatch(g.drawn.at(-1), asks, 'after the yes');
  g.tools.close();
  g.tools.take(start); assert.match(g.drawn.at(-1), asks, 'the second time');
  g.tools.close();
  g.tools.take({ kind: 'interpreter', do: 'choose', mine: 'en', languages: [them], online: 'OpenAI', mark: '', lang: 'en' });
  g.tools.tap(); assert.match(g.drawn.at(-1), asks, 'chosen on the glasses');
  assert.equal(g.on, false);
  assert.deepEqual(g.posts, []);
});
