// The assistant when something goes wrong between the orders of one sentence, and afterwards: what was done and what
// was not is said as it is, and what was done can still be taken back.
import './fixtures/engine.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor, featureRoute } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import * as assistant from '../assistant/index.mjs';
import { makeAssistant } from '../chat/assistant.mjs';
import { makeTools } from '../glasses/index.js';
import did from '../glasses/did.js';
import { SAID } from '../glassapps/runner.mjs';
SAID.ms = 20000;   // not about slowness: a busy computer must not fail these

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-wrong-'));
const NEAR = { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: { questionsHere: true } };
const ctxOf = (text, more = {}) => {
  const zh = /\p{Script=Han}/u.test(text), c = { text, zh, lang: zh ? 'zh' : 'en', cfg: NEAR, script: async (t) => t, encrypted: true, tools: true, typed: true, about: null, mark: '', zone: '', folder, appsFolder: folder,
    talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) },
    write: async () => 'NONE', ...more };
  c.later = () => c; return c;
};
const COUNT = `app({ start(g) { g.show('start'); }, said(g, words, found) { let n = g.load('n', 0); if (!found.ask) { n += (found.number ?? 1); g.save('n', n); } g.show({ top: 'x', body: n + ' today' }); } });`;
const { store, runner } = glassApps(ctxOf('x'));
const make = (name) => store.save('', { name, stays: false, hears: { en: ['add {number}'], zh: ['加{number}(个|次)'] } }, COUNT);
const pushups = make('Push-ups'), situps = make('Sit-ups'), squats = make('Step-ups');
after(() => { runner.end(); connectorsFor(folder).stop(); fs.rmSync(folder, { recursive: true, force: true }); });
const say = async (text, more) => { const ctx = ctxOf(text, more), hit = await featureFor(text, ctx); return hit && { by: hit.feature.name, ...(await hit.feature.run(hit.asked, ctx)) }; };
const clear = () => { assistant.forget('new'); for (const id of [pushups, situps, squats]) { runner.drop(id); store.forgetKept(id); } };
/** Until restored, nothing of this app can be written: a full disk, or a file that another program holds. */
function cannotWrite(t, app) {
  const real = fs.writeFileSync;
  const m = t.mock.method(fs, 'writeFileSync', function (file, ...rest) {
    if (String(file).includes(`${path.sep}${app}${path.sep}`)) throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
    return real.call(this, file, ...rest);
  });
  return () => m.mock.restore();
}
const THREE = 'Add 10 to Push-ups and add 5 to Sit-ups and add 2 to Step-ups';

test('the second of three cannot be saved: the other two are done, it is said as not done, and they can be taken back', async (t) => {
  clear();
  const free = cannotWrite(t, situps);
  const r = await say(THREE);
  free();
  assert.deepEqual([store.kept(pushups), store.kept(situps), store.kept(squats)], [{ n: 10 }, {}, { n: 2 }]);
  const of = (name) => r.tool.lines.filter((l) => l.from === name || l.text.includes(name));
  assert.equal(of('Push-ups')[0].done, true); assert.equal(of('Step-ups')[0].done, true);
  assert.equal(of('Sit-ups')[0].no, true, r.reply); assert.match(of('Sit-ups')[0].text, /not saved/);
  assert.equal(r.tool.undo, true);
  assert.equal((await featureRoute('phone', 'POST', 'did-undo')(ctxOf(''), { body: { id: r.tool.id } })).ok, true);
  assert.deepEqual([store.kept(pushups), store.kept(squats)], [{}, {}]);
});

test('taking back while one app cannot be written: said so, the rest is taken back, and it can be tried again', async (t) => {
  clear();
  assistant.seen((await say(THREE)).tool.id);
  const r = await say(THREE);
  const did = featureRoute('phone', 'POST', 'did-undo'), free = cannotWrite(t, squats);
  const first = await did(ctxOf(''), { body: { id: r.tool.id } });
  free();
  assert.deepEqual(first, { ok: false, again: true });
  assert.deepEqual([store.kept(pushups), store.kept(situps), store.kept(squats)], [{ n: 10 }, { n: 5 }, { n: 4 }]);
  assert.equal((await did(ctxOf(''), { body: { id: r.tool.id } })).ok, true);
  assert.deepEqual(store.kept(squats), { n: 2 });
});

test('"undo that", said, while the disk is full: not "too late", and said once more it works', async (t) => {
  clear();
  assistant.seen((await say(THREE)).tool.id);
  const r = await say(THREE), about = { kind: 'did', id: r.tool.id }, free = cannotWrite(t, pushups);
  const no = await say('undo that', { about });
  free();
  assert.match(no.reply, /could not save[\s\S]*again/i, no.reply);
  assert.deepEqual(no.tool, { kind: 'did', do: 'again', id: r.tool.id });
  assert.equal((await say('undo that', { about })).reply, 'Taken back.');
  assert.deepEqual(store.kept(pushups), { n: 10 });
});


test('the card: not all of it could be taken back, so it says that and stays for another try', async () => {
  let text = '', answer = { ok: false, again: true };
  const tools = makeTools({ confirms: false, sure: () => true, kinds: [did], now: (() => { let t = 0; return () => (t += 1000); })(), current: () => text, home() {},
    draw(said) { text = said; }, post: async (name) => (name === 'did-undo' ? answer : {}) });
  const settle = () => new Promise((r) => { setTimeout(r, 5); });
  tools.take({ kind: 'did', id: 'a1', lines: [{ from: 'Push-ups', text: '10 today', done: true }], also: [], next: [], open: null, undo: true, lang: 'en' });
  tools.up(); await settle();
  assert.match(text, /Not all of it was taken back/); assert.match(text, /Up: take back/);
  answer = { ok: true }; tools.up(); await settle();
  assert.match(text, /^Taken back\./);
  // said instead of swiped: the same card, with the same words
  tools.take({ kind: 'did', id: 'b2', lines: [{ from: 'Push-ups', text: '10 today', done: true }], also: [], next: [], open: null, undo: true, lang: 'zh' });
  tools.take({ kind: 'did', do: 'again', id: 'b2', lang: 'zh' });
  assert.match(text.replace(/\n/g, ''), /没有全部撤回/); assert.match(text, /上滑：撤回/);
});

test('the chat on the computer never says "nothing was changed" when part was taken back', async () => {
  const chat = makeAssistant({ feature: async () => ({ ok: false, again: true }) });
  await assert.rejects(chat.undo('a1'), (e) => e.said === true && /Not all of it/.test(e.message) && /没有全部撤回/.test(e.none.zh));
});

test('"undo that" after a restart: the timer that this takes back is not left unsaid behind "can not be taken back"', async () => {
  // the computer no longer knows the card
  const r = await say('undo that', { about: { kind: 'did', id: 'from-before-the-restart' } });
  assert.equal(r.tool.late, true);
  let text = '';
  const tools = makeTools({ confirms: false, sure: () => true, kinds: [did, ...await Promise.all(['timer', 'list'].map(async (f) => (await import(`../glasses/${f}.js`)).default))], now: () => 0, current: () => text, home() {}, draw(said) { text = said; }, post: async () => ({}) });
  tools.take({ kind: 'did', id: r.tool.id, lines: [{ from: 'Push-ups', text: '10 today', done: true }], also: [{ kind: 'timer', do: 'start', seconds: 60 }], next: [], open: null, undo: true, lang: 'en' });
  tools.take({ ...r.tool, lang: 'en' });
  assert.match(text.replace(/\n/g, ' '), /Only the timer, focus session or list was taken back/);
});
