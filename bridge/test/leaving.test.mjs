// The one screen before the AI goes from LM Studio to a company (panel/leaving.js), on a page of stand-ins,
// and the three addresses of the computer's screen it needs, on a real server.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { leaving } from '../panel/leaving.js';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const read = (name) => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const soon = () => new Promise((done) => setTimeout(done, 5));

/** A page that only holds what is put on it. */
function page() {
  const make = (tag) => ({ tag, kids: [], dataset: {}, attrs: {}, hidden: false, checked: false, disabled: false, textContent: '',
    append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, setAttribute(n, v) { this.attrs[n] = v; }, removeAttribute(n) { delete this.attrs[n]; },
    showModal() { this.open = true; }, close() { this.open = false; }, remove() { page.body.kids = page.body.kids.filter((x) => x !== this); }, focus() { page.focused = this; } });
  const page = { body: null, createElement: make };
  page.body = make('body');
  const all = (el) => [el, ...el.kids.flatMap((k) => (typeof k === 'object' ? all(k) : []))];
  page.all = () => all(page.body);
  page.words = () => page.all().map((e) => e.textContent).filter(Boolean).join(' | ');
  page.button = (re) => page.all().find((e) => e.tag === 'button' && !e.hidden && re.test(e.textContent));
  page.tick = (id, on = true) => { const t = page.all().find((e) => e.dataset.id === id); t.checked = on; t.onchange(); };
  page.box = () => page.all().find((e) => e.tag === 'dialog');
  return page;
}

const HELD = {
  holding: { questions: 2 }, 'pc/kept': { items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }, 'pc/reminders': { ids: [] }, 'pc/stage-talks': { talks: [{ id: 't1' }] },
  'pc/glassapps': { apps: [{ id: 'x', kept: 40 }, { id: 'y', kept: 0 }] }, 'pc/words': { words: [{ word: 'Priya' }] }, 'pc/papers': { papers: [] }, 'pc/cards': { sets: [] },
};
/** The screen, opened; did: what was asked of the computer, in order. */
async function open({ fails = [], check, ...more } = {}) {
  const doc = page(), did = [], out = { doc, did, answer: undefined, reads: 0 };
  globalThis.document = doc;
  leaving({ to: 'openai', get: async (route) => { out.reads++; return HELD[route]; }, post: async (route, body) => { did.push([route, body]); if (fails.includes(route)) throw new Error('disk'); return { ok: true }; },
    check: check && (async () => { did.push(['check']); await check(); }), ...more }).then((a) => { out.answer = a; });
  await soon();
  return out;
}

test('it says what changes, counts only what is there, ticks nothing, and does nothing until a button', async () => {
  const s = await open(), words = s.doc.words();
  assert.match(words, /With ChatGPT, assume nothing is private/);
  assert.match(words, /goes to OpenAI over the internet/);
  for (const line of ['This conversation, and any timers and lists on the glasses · 2 questions', 'Notes and remembered lines · 3 notes', 'Your talks · 1 talk', 'What your apps saved · 1 app', 'My words · 1 word', 'All of it', 'This cannot be undone']) assert.ok(words.includes(line), line);
  assert.doesNotMatch(words, /Reminders for other days|Your papers ·|Your cards/);
  assert.equal(s.doc.all().filter((e) => e.checked).length, 0, 'nothing is ticked beforehand');
  assert.equal(s.doc.button(/^Delete/), undefined, 'no deleting button without a tick');
  assert.deepEqual([s.did, s.answer], [[], undefined], 'nothing is sent or deleted and nothing switches by itself');
  assert.equal(s.doc.box().open, true);
});

test('the keyboard is on "Stay with LM Studio", and Esc stays', async () => {
  const s = await open();
  assert.equal(s.doc.focused.textContent, 'Stay with LM Studio'); assert.equal(s.doc.focused.autofocus, true);
  s.doc.tick('notes'); s.doc.box().oncancel({ preventDefault() {} }); await soon();
  assert.deepEqual([s.answer, s.did, s.doc.box()], [false, [], undefined]);
  const t = await open(); t.doc.button(/^Stay/).onclick(); await soon(); assert.deepEqual([t.answer, t.did], [false, []]);
});

test('the other button says it deletes nothing, and what was ticked is gone before the answer is "switch"', async () => {
  const s = await open({ check: async () => {} });
  s.doc.tick('notes'); s.doc.tick('words');
  const both = s.doc.button(/^Delete/); assert.equal(both.textContent, 'Delete what I ticked and use ChatGPT');
  assert.ok(s.doc.button(/^Use ChatGPT, delete nothing$/)); s.doc.tick('notes', false); s.doc.tick('words', false); assert.ok(s.doc.button(/^Use ChatGPT$/)); s.doc.tick('notes'); s.doc.tick('words');
  const info = await open({ info: true }); info.doc.tick('talk'); for (const words of ['Keep it as it is, delete nothing', 'Back to LM Studio, delete nothing', 'Delete what I ticked']) assert.ok(info.doc.button(new RegExp(`^${words}$`)), words);
  globalThis.document = s.doc;
  both.onclick(); await soon();
  assert.deepEqual(s.did, [['check'], ['pc/kept-delete-all', { ids: ['a', 'b', 'c'] }], ['pc/words', { removeAll: true, words: ['Priya'] }]]);
  assert.equal(s.answer, true);
  const all = await open(); all.doc.tick('all'); all.doc.button(/^Delete/).onclick(); await soon();
  assert.deepEqual(all.did.map(([r]) => r), ['holding/forget', 'pc/kept-delete-all', 'pc/stage-delete', 'pc/glassapp-forget', 'pc/words']);
});

test('a deletion that fails: not switched, and it says what stayed; a key that fails: nothing is deleted', async () => {
  const s = await open({ fails: ['pc/words'] });
  s.doc.tick('notes'); s.doc.tick('words'); s.doc.button(/^Delete/).onclick(); await soon(); await soon();
  assert.equal(s.answer, undefined); assert.match(s.doc.words(), /Not switched\. Still on this computer: My words\./);
  const t = await open({ check: async () => { throw new Error('OpenAI did not accept the API key.'); } });
  t.doc.tick('all'); t.doc.button(/^Delete/).onclick(); await soon();
  assert.deepEqual([t.did, t.answer], [[['check']], undefined]); assert.match(t.doc.words(), /did not accept/);
});

test('from one company to another: the warning only; in Chinese, both scripts', async () => {
  const s = await open({ local: false }); assert.equal(s.reads, 0); assert.equal(s.doc.all().filter((e) => e.tag === 'input').length, 0);
  assert.match((await open({ language: 'zh' })).doc.words(), /使用 ChatGPT，请当作没有任何隐私[^]*继续用 LM Studio/);
  assert.match((await open({ language: 'zh-Hant' })).doc.words(), /請當作沒有任何隱私/);
});

test('every way to a company on the computer goes through that screen before anything is saved', () => {
  const panel = read('panel.js'), builder = read('panel/builder.js');
  assert.match(panel, /if \(!await askToLeave\(p, \{ check: [^\n]*\n\s+note\([^\n]*\n\s+settings = await post\('settings', \{ provider: p/);
  assert.match(panel, /if \(switching && !await askToLeave\([^]*?settings = await post\('settings', \{ \.\.\.data, \.\.\.\(switching \? \{ cloudOk: true \}/);
  assert.ok(builder.indexOf('await leave(service') > 0 && builder.indexOf('await leave(service') < builder.indexOf("await call('settings', { build:"));
  assert.doesNotMatch(read('panel.html'), /home-key-ok|cloud-ok|build-ok/, 'the tick boxes are gone');
});

test('a company chosen by the settings file is said once; forget everything and reminders from the computer', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leaving-')), port = await freePort(), token = 'made-up-token-0123456789abcdefgh';
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: { ...cleanEnv(), PATH: process.env.PATH, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: token, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'),
    PROVIDER: 'openai', OPENAI_API_KEY: 'made-up', OPENAI_BASE_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', OWN_WINDOW: '0' }, stdio: 'ignore' });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  const at = `http://127.0.0.1:${port}/k/${token}/`;
  const ask = async (route, body, origin = `http://127.0.0.1:${port}`) => fetch(at + route, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) } : {});
  for (let i = 0; i < 100; i++) { try { if ((await ask('holding')).ok) break; } catch { /* not up yet */ } await new Promise((done) => setTimeout(done, 100)); }
  assert.deepEqual(await (await ask('holding')).json(), { questions: 0, untold: { to: 'openai', builds: false } });
  assert.equal((await ask('holding/forget', {}, 'https://elsewhere.example')).status, 403);
  assert.equal((await ask('holding/told', { to: 'openai' })).status, 200);
  assert.equal((await (await ask('holding')).json()).untold, null);
  assert.equal((await ask('holding/forget', {})).status, 200);
  assert.deepEqual(await (await ask('pc/reminders')).json(), { ids: [] });
});
