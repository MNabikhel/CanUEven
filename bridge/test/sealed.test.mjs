// The same Wi-Fi, listened to: neither the key nor anything said can be read between the phone and the computer
// (sealed.mjs, glasses/line.js, glasses/seal.js; docs/security.md, "The same Wi-Fi"). The real server, the real way
// of the page, and between them somebody who writes down every byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched, sound, KEY } from './fixtures/watch.mjs';
import { listener, phone, fetchAs } from './fixtures/listener.mjs';
import { savedCode } from '../sealed.mjs';

const ASKED = 'Quittenmarmelade', ANSWERED = 'Zwetschgenkuchen', SAID = 'Hagebuttentee';
const start = async (t, more = {}) => {
  const w = await watched(t, { marks: [ASKED, ANSWERED, SAID], answer: `It goes well with ${ANSWERED}.`, heard: `what about ${SAID}`, ...more });
  const l = await listener(w.port); t.after(l.close);
  return { w, l, code: () => savedCode(path.join(w.dir, '.bridge-seal'), KEY) };
};
const live = async (r) => (await r.text()).trim().split('\n').map((x) => JSON.parse(x));
const SOUND = sound(), PIECE = SOUND.subarray(20000, 20032);

test('a listener reads neither key, question, sound nor answer; with an old code all of it is there to read', async (t) => {
  const { w, l, code } = await start(t);
  // first the old way, through the same ears: a check that hears nothing here would prove nothing below
  const plain = fetchAs(l.port);
  assert.match(await (await plain(`/k/${KEY}/ask-text`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: `what goes with ${ASKED}` }) })).text(), new RegExp(ANSWERED));
  assert.match(await (await plain(`/k/${KEY}/ask-audio?stream=live`, { method: 'POST', body: SOUND })).text(), new RegExp(SAID));
  for (const mark of [KEY, ASKED, ANSWERED, SAID, PIECE]) assert.notDeepEqual(l.heard(mark), [], `the listener hears ${mark} on the old way`);
  assert.equal((await w.get('pc', { from: 'computer' })).json.phoneWay, 'open');
  const { codeAt } = (await w.get('pc', { from: 'computer' })).json;

  l.forget();
  const scanned = code(), p = await phone(l.port, scanned);
  assert.equal((await p.json('health')).ok, true);
  assert.match((await p.json('ask-text', { text: `what goes with ${ASKED}` })).reply, new RegExp(ANSWERED));
  const lines = await live(await p.ask('ask-audio?stream=live&zone=Europe%2FBerlin', { method: 'POST', body: SOUND, headers: { 'X-Page': 'abcd1234' } }));
  assert.ok(lines[0].heard.includes(SAID) && lines.at(-1).done && lines.at(-1).reply.includes(ANSWERED), JSON.stringify(lines));
  const pc = (await w.get('pc', { from: 'computer' })).json;
  assert.equal(pc.phoneWay, 'sealed', 'an old code counts no more once it opens nothing'); assert.notEqual(pc.codeAt, codeAt, 'Home draws the next code');
  const secret = scanned.split('#')[1];
  for (const mark of [KEY, ASKED, ANSWERED, SAID, PIECE, secret, secret.slice(-22), 'abcd1234', 'made-up/model']) assert.deepEqual(l.heard(mark), [], `the listener reads ${mark}`);
  // which kind of thing is asked for does not show either (the page itself names them all: its code is public)
  for (const mark of ['ask-', 'health', 'zone=', 'json']) assert.ok(!l.sent().includes(mark), mark);
  assert.ok(l.sent().length > SOUND.length, 'and it did go past the listener');
});

test('what is taken along: a listener reads it with an old code only, and Home says which it is', async (t) => {
  const { w, l, code } = await start(t), home = async (name, body) => (await w.post(`pc/${name}`, body, { from: 'computer', headers: { 'Content-Type': 'application/json' } })).json, FIRST = 'Dornwiesel', SECOND = 'Kranichtor';
  assert.equal((await home('along-add', { text: `Gate ${FIRST}`, lang: 'en' })).glasses.way, 'open', 'an old code may still be used');
  const old = await (await fetchAs(l.port)(`/k/${KEY}/do/stage-wait?on=1`)).json();
  assert.equal(old.along.cards[0].text, `Gate ${FIRST}`); assert.notDeepEqual(l.heard(FIRST), []); assert.equal((await home('along')).glasses.way, 'open');
  l.forget();
  const p = await phone(l.port, code()), now = await p.json('do/stage-wait?on=1');
  assert.equal(now.along.cards.length, 1); assert.equal((await home('along')).glasses.way, 'sealed');
  const next = p.json(`do/stage-wait?on=1&along=${now.along.mark}`); await home('along-add', { text: `Gate ${SECOND}`, lang: 'en' });
  assert.equal((await next).along.cards.at(-1).text, `Gate ${SECOND}`);
  for (const mark of [FIRST, SECOND]) assert.deepEqual(l.heard(mark), [], `the listener reads ${mark}`);
});

test('what a listener kept opens nothing: not the word of the page, not the old key, not the same bytes again', async (t) => {
  const { w, l, code } = await start(t), scanned = code(), p = await phone(l.port, scanned), plain = fetchAs(l.port);
  assert.equal((await p.json('health')).ok, true);
  const asked = async () => w.model.asked.filter((a) => JSON.stringify(a).includes(ASKED)).length;
  l.forget();
  await p.json('ask-text', { text: `what goes with ${ASKED}` });
  const before = await asked(), raw = l.sent(), at = raw.indexOf('\r\n\r\n') + 4, body = raw.subarray(at);
  const again = await plain('/s', { method: 'POST', body });
  assert.equal(again.status, 409, 'the same request a second time is refused');
  assert.equal(await asked(), before, 'and nothing is asked');
  const other = Buffer.from(body); other.writeUInt32BE(77, 18);                    // the same with another number: the pieces do not fit it
  assert.equal((await plain('/s', { method: 'POST', body: other })).status, 400);
  // the word in the address opens the page and its scripts, and no more
  assert.equal((await plain(`/k/${p.word}/`, { headers: { Accept: 'text/html' } })).status, 200);
  for (const route of ['health', 'pc', 'qr.svg', 'settings', 'panel', 'panel.js', 'do/kept-yes']) assert.equal((await plain(`/k/${p.word}/${route}`)).status, 404, route);
  assert.equal((await plain(`/k/${p.word}/ask-text`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"text":"hello"}' })).status, 404);
  const bare = await w.get('pc', { from: 'computer' }); assert.equal(bare.status, 200, 'this computer keeps its key');
  // the old key, heard in the days before: on no way in, also not one that says it came through a proxy
  for (const host of [`192.168.1.20:${w.port}`, `100.64.0.9:${w.port}`]) assert.equal((await fetchAs(l.port, host)(`/k/${KEY}/health`)).status, 404);
  assert.equal((await plain(`/k/${KEY}/health`, { headers: { 'X-Forwarded-For': '10.0.0.1' } })).status, 404);
  // nobody without the code gets in by asking for it: the word was used
  const stranger = await phone(l.port, scanned, { whole: false });
  assert.equal((await stranger.ask('health')).status, 404);
  assert.equal((await p.json('health')).ok, true, 'and the phone that is in stays in');
});

test('a phone is never this computer: its own screens, settings and code stay shut, whatever stands inside', async (t) => {
  const { l, w, code } = await start(t);
  const p = await phone(l.port, code(), { host: `localhost:${w.port}` });             // even from this computer
  assert.equal((await p.json('health')).ok, true);
  const headers = { Host: 'localhost', Origin: `http://localhost:${w.port}`, 'Sec-Fetch-Site': 'same-origin' };
  for (const route of ['pc', 'qr.svg', 'settings', 'panel', 'holding', 'apps', 'chat', '../../../k/x', '//x/health']) assert.equal((await p.ask(route, { headers })).status, 404, route);
  assert.equal((await p.ask('settings', { method: 'POST', body: '{}', headers: { ...headers, 'Content-Type': 'application/json' } })).status, 404);
  assert.equal((await p.ask('health', { method: 'DELETE' })).status, 200, 'no other kind of request than asking and sending');
});

test('an app that leaves out what stands behind #: sealed all the same, let in once, and two with one word are both sent away', async (t) => {
  const { w, l, code } = await start(t), scanned = code(), p = await phone(l.port, scanned, { whole: false });
  assert.equal((await p.json('health')).ok, true);
  assert.notEqual(code(), scanned, 'Home shows another code now');
  const t0 = Date.now();
  assert.match((await p.json('ask-text', { text: `what goes with ${ASKED}` })).reply, new RegExp(ANSWERED));
  assert.ok(Date.now() - t0 < 8000);
  for (const mark of [KEY, ASKED, ANSWERED, p.kept[0]]) assert.deepEqual(l.heard(mark), [], mark);
  // loaded again, it comes with what it was given
  const back = await phone(l.port, scanned, { whole: false, access: p.kept[0] });
  assert.equal((await back.json('health')).ok, true);

  // a stranger who heard the word was quicker: the phone comes second, and the stranger is out too
  const next = code(), thief = await phone(l.port, next, { whole: false });
  assert.equal((await thief.json('health')).ok, true);
  const did = thief.json('ask-text', { text: `tell me about ${ASKED}` }).catch(() => null), n = w.model.asked.length;
  const owner = await phone(l.port, next, { whole: false });
  assert.equal((await owner.ask('health')).status, 404, 'the page says: scan the code on Home');
  await did;
  assert.equal(w.model.asked.length, n, 'nothing was done for the stranger, who had to wait');
  assert.equal((await thief.ask('health')).status, 404);
  assert.equal((await back.json('health')).ok, true, 'the phone from before stays in');
  assert.equal((await (await phone(l.port, code())).json('health')).ok, true, 'and the new code works');
  // the phone that has all of the code sends away a stranger who took its word
  const third = code(), quick = await phone(l.port, third, { whole: false });
  assert.equal((await quick.json('health')).ok, true);
  assert.equal((await (await phone(l.port, third)).json('health')).ok, true);
  assert.equal((await quick.ask('health')).status, 404);
});

test('a restart, a new key, a damaged file', async (t) => {
  const { w, l, code } = await start(t), scanned = code(), p = await phone(l.port, scanned);
  assert.equal((await p.json('health')).ok, true);
  const file = path.join(w.dir, '.bridge-seal');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  const kept = l.sent(); await w.stop();
  const again = await watched(t, { dir: w.dir, port: w.port });
  const body = kept.subarray(kept.lastIndexOf('\r\n\r\n') + 4);
  const plain = fetchAs(w.port);
  assert.equal((await plain('/s', { method: 'POST', body })).status, 404, 'what was heard before the restart is not known any more');
  assert.equal((await p.json('health')).ok, true, 'the open page goes on by itself');
  assert.equal((await plain(`/k/${KEY}/health`)).status, 404, 'the old key stays shut');
  await again.stop();
  // the file with the code is damaged: a new code, and the old key does not come back to life
  fs.writeFileSync(file, '\0\0\0');
  const third = await watched(t, { dir: w.dir, port: w.port, env: { BRIDGE_TOKEN: undefined }, before: (dir) => fs.writeFileSync(path.join(dir, '.bridge-token'), `${KEY}\n`) });
  assert.equal((await plain(`/k/${KEY}/health`)).status, 404);
  assert.equal((await p.ask('health')).status, 404, 'the code from before is over');
  assert.equal((await (await phone(w.port, savedCode(file, KEY))).json('health')).ok, true);
  await third.stop();
});
