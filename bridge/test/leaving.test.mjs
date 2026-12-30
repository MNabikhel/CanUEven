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

test('from one company to another, the button that changes nothing names the one that stays', async () => {
  for (const [to, from, language, words] of [['anthropic', 'openai', 'en', 'Stay with ChatGPT'], ['copilot', 'openai', 'en', 'Stay with ChatGPT'], ['openai', 'copilot', 'en', 'Stay with GitHub Copilot'], ['anthropic', 'openai', 'zh', '继续用 ChatGPT'], ['anthropic', 'openai', 'zh-Hant', '繼續用 ChatGPT'], ['anthropic', undefined, 'en', 'Change nothing']]) {
    const s = await open({ local: false, to, from, language });
    assert.equal(s.doc.focused.textContent, words); assert.doesNotMatch(s.doc.words(), /LM Studio/);
    s.doc.focused.onclick(); await soon(); assert.equal(s.answer, false);
  }
  assert.match(read('panel.js'), /SERVICES\[settings\?\.provider\] \? \{ from: settings\.provider \}/); assert.match(read('panel/builder.js'), /from: builder\.cloud \? builder\.service : 'lmstudio'/);
});

test('without LM Studio on this computer nobody is asked to stay with it: from Home, Settings and Apps the button says "Change nothing"', async () => {
  const js = read('panel.js'), at = js.indexOf('async function askToLeave('), code = js.slice(at, js.indexOf('\n}\n', at) + 2).replace(/await import\([^)]*\)/, '{ leaving: (x) => x }');
  const asked = (llm, provider, more) => new Function('health', 'settings', 'SERVICES', 'pageLanguage', 'call', 'posted', 'inScreen', `${code}; return askToLeave;`)({ llm }, { provider }, { openai: {}, anthropic: {}, copilot: {} }, () => 'en', async (route) => HELD[route], async () => ({}), (x) => `in Chinese: ${x}`)('openai', more);
  const none = { ok: false, none: true }, here = { ok: false }, home = {}, form = { local: true }, builder = { builds: true, local: true, from: 'lmstudio' };
  for (const [llm, more, words] of [[none, home, 'Change nothing'], [none, form, 'Change nothing'], [none, builder, 'Change nothing'], [none, { builds: true, local: false, from: 'anthropic' }, 'Stay with Claude'],
    [here, home, 'Stay with LM Studio'], [here, form, 'Stay with LM Studio'], [here, builder, 'Stay with LM Studio']]) {
    const s = await open(await asked(llm, 'lmstudio', more));
    assert.equal(s.doc.focused.textContent, words); s.doc.focused.onclick(); await soon(); assert.deepEqual([s.answer, s.did], [false, []]);
  }
  await assert.rejects((await asked(none, 'lmstudio', { check: async () => { throw new Error('Refused.'); } })).check(), /^Error: in Chinese: Refused\.$/, 'a refused key is said in the language of the page');
  for (const [language, words] of [['zh', '什么都不改'], ['zh-Hant', '什麼都不改']]) assert.equal((await open({ from: '', language })).doc.focused.textContent, words);
});

test('another company only for building apps: nothing is said to change for the questions', async () => {
  for (const [to, language, form, not] of [['openai', 'en', /What you say an app should do, and its code, now go to OpenAI/, /What you ask or say|What an app saved/], ['copilot', 'en', /What you say an app should do, and its code, now go to GitHub/, /What you ask or say|What an app saved/],
    ['openai', 'zh', /今后你对应用的要求和应用的代码会经互联网发送给 OpenAI/, /你问的、说的|应用里保存/], ['copilot', 'zh', /今后你对应用的要求和应用的代码会经互联网发送给 GitHub/, /你问的、说的|应用里保存/]]) {
    const words = (await open({ local: false, builds: true, from: 'anthropic', to, language })).doc.words();
    assert.match(words, form); assert.doesNotMatch(words, not); assert.match(words, /Stay with Claude|继续用 Claude/);
  }
});

test('with GitHub Copilot it says that GitHub may train its AI with it, and where that is switched off', async () => {
  for (const [language, form] of [['en', /to train its AI, unless you switch that off/], ['zh', /训练它的 AI/]]) {
    for (const more of [{}, { builds: true }, { local: false }]) { const s = await open({ to: 'copilot', language, ...more }); assert.match(s.doc.words(), form); assert.match(s.doc.words(), /Allow GitHub to use my data for AI model training/); }
    assert.doesNotMatch((await open({ to: 'openai', language })).doc.words(), form);
  }
});
test('every way to a company on the computer goes through that screen before anything is saved', () => {
  const panel = read('panel.js'), builder = read('panel/builder.js');
  assert.match(panel, /const answer = await askToLeave\(p, [^\n]*\n\s+if \(answer === null\) return;\n\s+if \(!answer\) [^\n]*\n\s+note\([^\n]*\n\s+settings = await post\('settings', \{ provider: p/);
  assert.match(panel, /const answer = switching \? await askToLeave\([^]*?settings = await post\('settings', \{ \.\.\.data, \.\.\.\(switching \? \{ cloudOk: true \}/);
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
  assert.deepEqual(await (await ask('holding')).json(), { questions: 0, texts: 0, along: 0, carried: 0, appReminders: 0, building: 0, picture: false, untold: { to: 'openai', builds: false } });
  assert.equal((await ask('holding/forget', {}, 'https://elsewhere.example')).status, 403);
  assert.equal((await ask('holding/told', { to: 'openai' })).status, 200);
  assert.equal((await (await ask('holding')).json()).untold, null);
  assert.equal((await ask('holding/forget', {})).status, 200);
  assert.deepEqual(await (await ask('pc/reminders')).json(), { ids: [] });
});

test('a second call while the screen is opening or open answers nothing, so no caller acts on it', async () => {
  const s = await open();
  let second = 'none';
  leaving({ to: 'openai', get: async (route) => HELD[route], post: async () => ({}) }).then((a) => { second = a; });
  await soon();
  assert.equal(second, null); assert.equal(s.doc.all().filter((e) => e.tag === 'dialog').length, 1);
  s.doc.button(/^Stay/).onclick(); await soon();
  let third = 'none'; leaving({ to: 'openai', get: async (route) => HELD[route], post: async () => ({}) }).then((a) => { third = a; }); await soon();
  assert.equal(third, 'none'); assert.equal(s.doc.all().filter((e) => e.tag === 'dialog').length, 1, 'closed, it opens again');
  assert.match(read('panel.js'), /if \(answer === null\) return;/);
});

test('the conversation line names what else "forget everything" takes, and only what is there', async () => {
  HELD.holding = { questions: 2, texts: 2, appReminders: 1, building: 1, picture: true };
  try {
    const words = (await open()).doc.words();
    assert.ok(words.includes('This conversation, 2 texts waiting on Home, 1 reminder set by an app, 1 app being built, the picture in use, and any timers, lists and steps on the glasses · 2 questions'), words);
    assert.match((await open({ language: 'zh' })).doc.words(), /本次对话、2 段在主页等着的文字、1 个应用设的提醒、1 个正在制作的应用、正在使用的图片，以及眼镜上的计时、清单和步骤/);
  } finally { HELD.holding = { questions: 2 }; }
});

test('with a real server: a text waiting on Home is counted, forgetting takes it, and the key check the pages use is there', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leaving-')), port = await freePort(), token = 'made-up-token-0123456789abcdefgh';
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: { ...cleanEnv(), PATH: process.env.PATH, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: token, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'),
    LLM_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', OWN_WINDOW: '0', START_LM_STUDIO: '0' }, stdio: 'ignore' });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  const at = `http://127.0.0.1:${port}/k/${token}/`;
  const ask = async (route, body) => fetch(at + route, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(body) } : {});
  for (let i = 0; i < 100; i++) { try { if ((await ask('holding')).ok) break; } catch { /* not up yet */ } await new Promise((done) => setTimeout(done, 100)); }
  const said = await (await ask('ask-text', { text: 'put on my computer: water the beds' })).json();
  const held = await (await ask('holding')).json();
  assert.deepEqual([held.texts, held.appReminders, held.building, held.picture], [1, 0, 0, false], JSON.stringify(said));
  await ask('holding/forget', {});
  assert.equal((await (await ask('holding')).json()).texts, 0);
  // the builder's "delete and use" tries the key first: at the address of Settings, not under pc/
  assert.notEqual((await ask('settings/models', { provider: 'openai', apiKey: '' })).status, 404);
  assert.equal((await ask('pc/settings/models', { provider: 'openai', apiKey: '' })).status, 404);
  for (const [file, route] of [['panel/builder.js', /leave\(service[^\n]*check: \(\) => call\('settings\/models'/], ['panel.js', /const post = async \(route, data\)/]]) assert.match(read(file), route, file);
});

test('to a new person with nothing here only the change of AI is said, whole; anything held, or that cannot be read, brings the deleting part back', async () => {
  const before = { ...HELD }, none = { holding: { questions: 0, nothing: true }, 'pc/kept': { items: [] }, 'pc/stage-talks': { talks: [] }, 'pc/glassapps': { apps: [] }, 'pc/words': { words: [] } };
  try {
    for (const [language, warning] of [['en', /With ChatGPT, assume nothing is private[^]*what you ask or say to it goes to OpenAI over the internet[^]*Papers and pictures are never sent/], ['zh', /使用 ChatGPT，请当作没有任何隐私[^]*OpenAI/]]) for (const info of [false, true]) {
      Object.assign(HELD, none); const s = await open({ language, info }), words = s.doc.words();
      assert.match(words, warning); assert.doesNotMatch(words, /Delete|deleted|cannot be undone|删除/); assert.equal(s.doc.all().filter((e) => e.tag === 'input').length, 0);
      s.doc.focused.onclick(); await soon(); assert.deepEqual([s.answer, s.did], [info ? 'keep' : false, []]);
    }
    for (const [route, has] of [['pc/kept', { items: [{ id: 'a' }] }], ['pc/words', { damaged: true }], ['holding', { questions: 0 }]]) { Object.assign(HELD, none, { [route]: has }); assert.match((await open()).doc.words(), /Delete personal info first\?/, route); }
  } finally { for (const k of Object.keys(HELD)) delete HELD[k]; Object.assign(HELD, before); }
});

test('with a real server: "nothing here" is certain only on the first start, until something is asked or a phone page opens', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leaving-')), file = path.join(dir, '.bridge-token'); let child;
  const start = async (more = {}) => {
    const port = await freePort();
    child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: { ...cleanEnv(), PATH: process.env.PATH, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), LLM_URL: 'http://127.0.0.1:1/v1', STT_CMD: 'x', OPEN_BROWSER: '0', OWN_WINDOW: '0', START_LM_STUDIO: '0', ...more }, stdio: 'ignore' });
    const ask = async (route, body) => fetch(`http://127.0.0.1:${port}/k/${more.BRIDGE_TOKEN ?? fs.readFileSync(file, 'utf8').trim()}/${route}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(body) } : {});
    for (let i = 0; i < 150; i++) { try { if ((await ask('holding')).ok) break; } catch { /* not up yet */ } await new Promise((done) => setTimeout(done, 100)); }
    return { ask, nothing: async () => (await (await ask('holding')).json()).nothing === true };
  };
  const stop = () => new Promise((done) => { child.once('exit', done); child.kill(); });
  t.after(async () => { await stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
  const touches = [(s) => s.ask('ask-text', { text: 'set a timer for 5 minutes' }), (s) => s.ask('chat/say', { text: 'what can you do' }), (s) => s.ask(''), (s) => s.ask('pc/own-apps-build', { request: 'count my push-ups' })];
  for (const [i, touch] of touches.entries()) {
    const s = await start(); assert.equal(await s.nothing(), true, `${i}: a first start`);
    for (const route of ['panel', 'pc', 'pc/setup', 'health', 'chat', 'pc/own-apps']) await s.ask(route);
    for (const route of ['pc/desk', 'pc/along']) assert.equal((await s.ask(route, {})).status, 200, route);      // the open page asks these by itself
    await s.ask('settings/models', { provider: 'openai', apiKey: '' }); assert.equal(await s.nothing(), true, `${i}: looking, and trying a key, leaves nothing`);
    await touch(s); assert.equal(await s.nothing(), false, String(i));
    await stop();
    if (i < touches.length - 1) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  assert.equal(await (await start()).nothing(), false, 'started again: it cannot know');
});

test('the line for the conversation is otherwise always there: the timers and lists on a phone cannot be known of, also right after a start', async () => {
  const before = { ...HELD };
  Object.assign(HELD, { holding: { questions: 0 }, 'pc/kept': { items: [] }, 'pc/stage-talks': { talks: [] }, 'pc/glassapps': { apps: [] }, 'pc/words': { words: [] } });
  try {
    assert.match((await open()).doc.words(), /Delete personal info first\?[^]*This conversation, and any timers and lists on the glasses/);
  } finally { for (const k of Object.keys(HELD)) delete HELD[k]; Object.assign(HELD, before); }
});

test('where only the builder of apps changes, nothing is said about what apps ask: that stays on this computer', async () => {
  const apps = await open({ builds: true });
  assert.match(apps.doc.words(), /Papers and pictures are never sent\./);
  assert.doesNotMatch(apps.doc.words(), /What an app saved/);
  apps.doc.box().oncancel(); await soon();
});
