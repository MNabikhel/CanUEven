// The promises of docs/security.md, "Who can reach it", "Limits" and "Someone who has the bridge key", watched from outside.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { watched, watchEnv, fakeModel, KEY } from './fixtures/watch.mjs';
import { FEATURES } from '../features/index.mjs';

// Another device that says it is this computer: the bridge listens to this computer only here, so a small part added at the
// start gives a request the address it names in x-comes-from, as if it had come over the Wi-Fi.
const COMES_FROM = `data:text/javascript,${encodeURIComponent("import http from 'node:http'; const emit = http.Server.prototype.emit; http.Server.prototype.emit = function (what, req, ...rest) { if (what === 'request') { delete req.socket.remoteAddress; const from = req.headers['x-comes-from']; if (from) Object.defineProperty(req.socket, 'remoteAddress', { value: from, configurable: true }); } return emit.call(this, what, req, ...rest); };")}`;
const NODE_OPTIONS = `${watchEnv('').NODE_OPTIONS} --import=${COMES_FROM}`;
const KEYS = ['Schluesselblume', 'Tuerklinke', 'Vorhaengeschloss'];

const files = (folder) => fs.readdirSync(new URL(`../${folder}/`, import.meta.url)).filter((f) => f.endsWith('.js'));
const named = (where) => FEATURES.flatMap((f) => Object.keys(f[where] ?? {})).map((a) => a.split(' '));
const json = { headers: { 'Content-Type': 'application/json' } };

// All that somebody who has the key can call from another device. An address that is new here is new to them too: what it
// lets them do has to stand in docs/security.md ("Someone who has the bridge key") before it is added to this list.
const FOR_THE_PHONE = `POST quiz-more
GET brief-more GET builder-news POST builder-start POST builder-idea POST builder-then POST builder-stop POST builder-ask POST builder-asked POST builder-decide
GET captions POST captions-hear POST captions-missed POST captions-asked
POST cards-keep POST cards-mark POST connect-yes
POST carried POST carried-take
POST did-seen
POST did-undo POST connect-no
POST app-said POST app-undo POST app-open GET app-look POST app-touch POST app-sound POST app-close GET app-reminders POST app-due POST app-forget POST app-delete
GET day GET reminders-due POST reminders-seen POST reminders-yes POST reminders-no
POST interpret-hear POST interpret-say POST kept-yes POST kept-no POST kept-forget POST kept-seen POST kept-ask
POST papers-plain GET photo-ready GET photo POST photo GET photo-read POST photo-done
POST practice-hear POST practice-reply POST practice-end GET stage-talk POST stage-hear GET stage-wait POST stage-got
GET shape-more POST connect-want GET connect-state POST connect-drop GET steps-more POST touch-hear POST seen POST sight-send
POST desk-write POST desk-put POST desk-off POST desk-drop POST walk-at
POST along-shown`.match(/\S+ \S+/g);

const SCREENS = [
  ...['panel', 'panel.js', ...files('panel').map((f) => `panel/${f}`), 'pc', 'qr.svg', 'settings', 'lmstudio', 'apps', 'update'].map((r) => ['GET', r]),
  ...['settings', 'settings/models', 'simulator', 'start-lm-studio', 'lmstudio/download', 'lmstudio/reload', 'update/check', 'update/download', 'update/forget', 'apps',
    ...['change', 'delete', 'open', 'undo'].map((w) => `apps/0123456789ab/${w}`)].map((r) => ['POST', r]),
  ...named('pc').map(([method, name]) => [method, `pc/${name}`]),
];

test('who can reach what: the real bridge, asked by a phone, another device, another web page and this computer', async (t) => {
  const w = await watched(t, { marks: KEYS, env: { NODE_OPTIONS, OPENAI_API_KEY: `sk-${KEYS[0]}`, ANTHROPIC_API_KEY: `sk-ant-${KEYS[1]}`, STT_API_KEY: KEYS[2] } });
  const call = (method, route, how) => (method === 'GET' ? w.get(route, how) : w.post(route, {}, { ...how, headers: { ...json.headers, ...how?.headers } }));

  await t.test('a phone with the key, also one that says it is this computer, gets "not found" for every screen and all that they can do', async () => {
    const others = { 'a phone': {}, 'a device that says it is this computer': { from: 'computer', headers: { 'x-comes-from': '192.168.1.50' } }, 'a visitor through a tunnel': { from: 'computer', headers: { 'X-Forwarded-For': '203.0.113.9' } } };
    for (const [who, how] of Object.entries(others)) {
      for (const [method, route] of SCREENS) {
        const r = await call(method, route, how);
        assert.deepEqual([r.status, r.text], [404, 'not found'], `${who}: ${method} ${route}`);
      }
      for (const [method, name] of named('pc')) if (!FOR_THE_PHONE.includes(`${method} ${name}`)) assert.equal((await call(method, `do/${name}`, how)).status, 404, `${who}: ${method} do/${name}`);
    }
    assert.equal((await w.get('panel', { from: 'computer' })).status, 200, 'this computer does get its screen');
  });

  await t.test("the phone's addresses are the ones that are written down", () => {
    assert.deepEqual(named('phone').map((a) => a.join(' ')).sort(), [...FOR_THE_PHONE].sort());
  });

  await t.test("nothing the phone can fetch holds an API key or the bridge key", async () => {
    const fetched = ['', 'sdk.js', 'health', ...files('glasses').map((f) => `glasses/${f}`), ...FOR_THE_PHONE.filter((a) => a.startsWith('GET ') && a !== 'GET stage-wait').map((a) => `do/${a.slice(4)}`)];
    for (const route of fetched) {
      const { text } = await w.get(route);
      for (const key of [...KEYS, KEY]) assert.ok(!text.toLowerCase().includes(key.toLowerCase()), `${route} holds ${key}`);
    }
  });

  await t.test('a change that another web page asks for on this computer is refused, whatever it would change', async () => {
    for (const Origin of ['https://evil.example', `http://localhost:${w.port + 1}`, 'null']) {
      for (const [method, route] of SCREENS) if (method === 'POST') assert.equal((await call(method, route, { from: 'computer', headers: { Origin } })).status, 403, `${Origin}: ${route}`);
    }
  });

  await t.test("the computer's screen takes scripts and pictures from CanUEven only, and no other page can put it in a frame", async () => {
    const { headers, text } = await w.get('panel', { from: 'computer' });
    const rules = Object.fromEntries(headers['content-security-policy'].split(';').map((r) => r.trim().split(/\s+/)).map(([name, ...from]) => [name, from.join(' ')]));
    for (const name of ['script-src', 'img-src', 'connect-src', 'frame-src']) assert.equal(rules[name], "'self'", name);
    for (const name of ['default-src', 'base-uri', 'form-action', 'frame-ancestors']) assert.equal(rules[name], "'none'", name);
    assert.deepEqual([...text.matchAll(/<(?:script|img|iframe)\b[^>]*\ssrc="([^"]*)"/g)].map((m) => m[1]).filter((src) => /^(?:[a-z]+:|\/\/)/i.test(src)), []);
  });

  await t.test('the page for the phone names no script, picture or style from anywhere else', async () => {
    const { text } = await w.get('');
    const from = [...text.matchAll(/<(?:script|img|iframe|link|source|audio|video)\b[^>]*\s(?:src|href)="([^"]*)"/g)].map((m) => m[1].replace(/^(?:\.\/)?v\/[0-9a-f]{16}\//, ''));   // pages.mjs puts a version in front
    assert.ok(from.includes('glasses/phone.js'));
    assert.deepEqual(from.filter((src) => /^(?:https?:|\/\/)/i.test(src)), []);
    for (const js of [text, ...files('glasses').map((f) => fs.readFileSync(new URL(`../glasses/${f}`, import.meta.url), 'utf8'))]) assert.doesNotMatch(js, /(?:import\s*\(?|from|fetch\(|\.src\s*=|url\()\s*["'`]?(?:https?:)?\/\/\w/);
  });

  await t.test('more than 30 seconds of sound is refused wherever sound can be sent, also a piece at a time', async () => {
    const long = Buffer.alloc(32000 * 32), sound = { headers: { 'Content-Type': 'application/octet-stream' } }, id = 'ab'.repeat(12);
    for (const route of ['ask-audio', `hear?id=${id}&from=0`, 'do/touch-hear', 'do/practice-hear', 'do/stage-hear', 'do/captions-hear', 'do/interpret-hear?mine=en&them=es']) {
      const r = await w.post(route, long, sound);
      assert.ok(r.status === 413 || r.status === 400, `${route}: ${r.status}`);
      assert.match(r.json.error, /30 seconds/, route);
    }
    const app = await w.post('do/app-sound', { s: 'x', sound: long.toString('base64') }, json);
    assert.equal(app.status, 413); assert.match(app.json.error, /30 seconds/);
    assert.deepEqual(w.programs(), [], 'none of it was turned into text');
  });

  await t.test('more than 2 MB is refused at every address that takes something, but for the papers added on this computer', async () => {
    const big = JSON.stringify({ text: 'a'.repeat(2 * 1024 * 1024 + 1) });
    const refused = async (route, how) => { const r = await w.post(route, big, { ...how, ...json }).catch((e) => ({ status: 413, cut: e.code })); return r.status === 413; };   // it may be cut off before it can read why
    const phone = ['ask-text', 'ask-again', 'ask-audio', `hear?id=${'cd'.repeat(12)}&from=0`, ...FOR_THE_PHONE.filter((a) => a.startsWith('POST ')).map((a) => `do/${a.slice(5)}`)];
    for (const route of phone) assert.ok(await refused(route), route);
    for (const route of ['settings', 'settings/models', 'apps', ...named('pc').filter(([method]) => method === 'POST').map(([, name]) => `pc/${name}`)]) {
      if (!['pc/papers-add', 'pc/papers-paste'].includes(route)) assert.ok(await refused(route, { from: 'computer' }), route);
    }
    assert.deepEqual(w.model.asked, []);
  });

  await t.test('another website is not listened to, even with the key', async () => {
    const r = await w.post('ask-text', { text: 'What is Quastelhof?' }, { headers: { Origin: 'https://evil.example', 'Content-Type': 'text/plain' } });
    assert.equal(r.status, 403);
    assert.deepEqual(w.model.asked, []);
  });
});

test('a question whose phone has gone away is cancelled at the model, however it was asked', async (t) => {
  // a door in front of the stand-in for LM Studio, which counts the requests that are open there
  let held = null, running = 0;
  const model = await fakeModel(async () => { await held; return 'Four.'; }), door = http.createServer((req, res) => {
    if (req.method === 'POST') { running++; res.on('close', () => { running--; }); }
    req.pipe(http.request({ host: '127.0.0.1', port: model.port, method: req.method, path: req.url, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }).on('error', () => res.destroy()));
  });
  await new Promise((r) => { door.listen(0, '127.0.0.1', r); });
  t.after(() => { door.closeAllConnections(); door.close(); model.close(); });
  const w = await watched(t, { env: { LLM_URL: `http://127.0.0.1:${door.address().port}/v1` } });
  const until = async (holds, what) => { for (const end = Date.now() + 15000; !holds();) { assert.ok(Date.now() < end, what); await new Promise((r) => setTimeout(r, 20)); } };
  const tools = { 'X-Tools': Buffer.from('{}').toString('base64') };
  const { turn } = (await w.ask('What is a fjord?', { query: 'stream=live' })).trim().split('\n').map((l) => JSON.parse(l)).at(-1);
  let go; held = new Promise((r) => { go = r; });
  try {
    for (const [how, route, body] of [['a question', 'ask-text', { text: 'What is a glacier?' }], ['"shorter"', 'ask-again', { how: 'shorter', turn }], ['a list', 'ask-text', { text: 'Make a packing list for the beach' }]]) {
      await until(() => !running, 'the model is free');
      const phone = http.request({ host: '127.0.0.1', port: w.port, method: 'POST', path: `/k/${KEY}/${route}`, headers: { Host: `192.168.1.20:${w.port}`, ...tools } });
      phone.on('error', () => {}).end(JSON.stringify(body));
      await until(() => running, `${how} reaches the model`);
      phone.destroy();
      await until(() => !running, `${how} is cancelled`);
    }
  } finally { go(); }
});
