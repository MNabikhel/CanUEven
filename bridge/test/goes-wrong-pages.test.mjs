// The two pages when things go wrong around them: CanUEven is gone and another program answers at its address, or
// CanUEven stops answering at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runPage, framesOf } from './page.mjs';

const panel = fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8');
const cut = (from, to) => { const i = panel.indexOf(from), j = panel.indexOf(to, i); assert.ok(i >= 0 && j > i, from); return panel.slice(i, j); };
const page = (body, type = 'text/html') => async () => new Response(body, { headers: { 'content-type': type } });
// what another program at the same address can answer with "all is well"
const OTHERS = [['a web page', '<!doctype html><p>Another program'], ['nothing', ''], ['other data', '{"status":"ok"}', 'application/json']];

test('the computer\'s screens: another program at CanUEven\'s address is not taken for CanUEven', async () => {
  const run = (fetch) => new Function('fetch', `${cut('async function call(', 'const post = ')}${cut('async function ask(text, onEvent', 'let busy = false;')}; let look = null; return { call, ask };`)(fetch);
  for (const [what, body, type] of OTHERS) {
    const { call, ask } = run(page(body, type));
    if (type !== 'application/json') await assert.rejects(call('pc'), /CanUEven has stopped\. Double-click the start file/, what);
    await assert.rejects(ask('hello', () => {}), /CanUEven has stopped\. Double-click the start file/, what);
  }
  assert.match(panel, /if \(!health\?\.llm\) health = null;/, 'an answer that is not about CanUEven leaves the screen saying it has stopped');
});

test('the phone page: another program at CanUEven\'s address is said in plain words, on the glasses too', async () => {
  for (const [what, body, type = 'text/html'] of OTHERS) {
    const r = await runPage({
      whileStarting: true, other: [body, type],
      steps: async (p) => {
        const [text, contentType] = p.opts.other;
        globalThis.fetch = async () => new Response(text, { headers: { 'content-type': contentType } });
        const st = document.getElementById('st');
        await p.until('the start', () => st.textContent && st.textContent !== 'Starting...');
        st.textContent = '';
        await window.askText('hello');
        await p.wait(50);
      },
    });
    const all = [...framesOf(r.calls), r.elements.lens.textContent, r.elements.st.textContent, r.elements['c-llm'].textContent].join('\n');
    assert.doesNotMatch(all, /undefined|Cannot read/, what);
    assert.match(r.elements.lens.textContent, /^Can't reach the computer\./, what);
    assert.match(r.elements['c-llm'].textContent, /Can't reach the computer\./, what);
  }
});

test('the computer\'s screens: when CanUEven is back, no screen goes on saying it has stopped', async () => {
  const leaf = (textContent) => ({ textContent, children: [] }), ran = [];
  const stale = leaf('CanUEven has stopped. Double-click the start file again and leave its window open.'), zh = leaf('CanUEven 已经停止。请再次双击启动文件，并让它的窗口一直开着。'),
    papers = leaf('CanUEven has stopped. Start it again with the start file.'), other = leaf('CanUEven has stopped being new.'),
    lens = { ...leaf('CanUEven 已经停止。请再次双击启动文件，并让它的窗口一直开着。'), id: 'lens' };
  const src = `let away = false, health = null, askedHealth = false, lm = null;
    ${cut('async function call(', 'const post = ')}${cut('async function refreshHealth()', '// ---- LM Studio: what')}
    return { call, refreshHealth };`;
  let up = false;
  const fetch = async () => { if (!up) throw new TypeError('Failed to fetch'); return new Response('{"llm":{"ok":true,"cloud":true},"stt":{}}'); };
  const $ = (id) => ({ hidden: id !== 'connectors' });
  const make = new Function('fetch', '$', 'document', 'wrote', 'showSayings', 'refreshLm', 'drawStatus', 'loadSettings', 'loadUpdate', 'refreshApps', 'whenConnect', 'whenThings', 'whenMay', 'inScreen', 'shows', src);
  const wrote = new WeakMap([[stale, stale.textContent]]);
  const s = make(fetch, $, { querySelectorAll: () => [stale, zh, papers, lens, other] }, wrote, () => {}, async () => {}, () => {}, () => ran.push('settings'), () => {}, () => {}, () => ran.push('connectors'), [], () => {}, (text) => `(zh) ${text}`, { tells: (text) => { lens.textContent = text; } });
  await s.refreshHealth();
  assert.match(stale.textContent, /^CanUEven has stopped/, 'it has not come back yet');
  up = true;
  await s.refreshHealth();
  for (const el of [stale, zh, papers]) assert.equal(el.textContent, 'CanUEven is running again. If something did not work, try it once more.');
  assert.equal(other.textContent, 'CanUEven has stopped being new.');
  assert.ok(!wrote.has(stale), 'the same news can be written there again');
  assert.equal(lens.textContent, '(zh) CanUEven is running again. If something did not work, try it once more.', 'the display of Try it is not put into Chinese by itself');
  assert.deepEqual(ran, ['connectors'], 'the screen that is open is read again');
  await s.refreshHealth();
  assert.equal(ran.length, 1, 'once');
});

test('the computer\'s screens: a CanUEven that stops answering is not shown as Ready for ever', async () => {
  const src = `let away = false, health = { ok: true, llm: {} }, askedHealth = true, lm = null;
    ${cut('async function call(', 'const post = ')}${cut('let silent = false;', '// ---- LM Studio: what')}
    return { refreshHealth, now: () => ({ health, silent }) };`;
  // a program that is frozen (on Windows: text marked in its window) takes the request and says nothing
  const fetch = (route, init) => new Promise((_, no) => { init?.signal?.addEventListener('abort', () => no(init.signal.reason)); });
  const none = () => {}, quick = { timeout: () => AbortSignal.timeout(20) };
  const s = new Function('fetch', 'AbortSignal', '$', 'document', 'wrote', 'showSayings', 'refreshLm', 'drawStatus', src)(fetch, quick, () => ({ hidden: true }), {}, new WeakMap(), none, async () => {}, none);
  const done = await Promise.race([s.refreshHealth().then(() => true), new Promise((r) => setTimeout(r, 2000, false))]);
  assert.ok(done, 'the question how it is doing ends by itself');
  assert.deepEqual(s.now(), { health: null, silent: true });
  const words = fs.readFileSync(new URL('../panel/screens.js', import.meta.url), 'utf8');
  assert.match(panel, /if \(silent\) \{ now\.title = 'CanUEven is not answering'; now\.lead = FROZEN; \}/);
  for (const line of ['CanUEven is not answering', 'Look at its start window. If text is marked there, press Enter in it. If nothing changes, close that window and double-click the start file again.']) {
    assert.ok(panel.includes(`'${line}'`), line);
    assert.ok(words.includes(`'${line}': '`), `also in Chinese: ${line}`);
  }
});

test('both pages: the language buttons work where the browser keeps nothing (storage off or full)', async (t) => {
  const { pageLanguage, keepLanguage } = await import('../glasses/language.js');
  const was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => { if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete globalThis.localStorage; });
  const store = (value) => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value });
  const refuse = () => { throw new Error('not allowed'); };
  store({ getItem: refuse, setItem: refuse });                                    // switched off
  keepLanguage('zh'); assert.match(pageLanguage(), /^zh/);
  keepLanguage('en'); assert.equal(pageLanguage(), 'en');
  store({ getItem: () => 'en', setItem: refuse });                                // full: the old choice stays readable
  keepLanguage('zh'); assert.match(pageLanguage(), /^zh/);
  let held = 'en';
  store({ getItem: () => held, setItem: (k, v) => { held = v; } });               // and keeps again
  keepLanguage('zh'); held = 'en'; assert.equal(pageLanguage(), 'en', 'what another window chose counts');
});

test('the computer\'s screens: a CanUEven that is busy (a long load of the speech model) is not said to be frozen', async () => {
  const src = `let away = false, health = null, askedHealth = false, lm = null;
    ${cut('async function call(', 'const post = ')}${cut('let silent = false;', '// ---- LM Studio: what')}
    return { refreshHealth, now: () => ({ health, silent, askedHealth }) };`;
  // the question how it is doing waits for the model; everything else is answered
  const fetch = (route, init) => (route !== 'health' ? Promise.resolve(new Response('{}'))
    : new Promise((_, no) => { init?.signal?.addEventListener('abort', () => no(init.signal.reason)); }));
  const none = () => {}, quick = { timeout: () => AbortSignal.timeout(20) };
  const s = new Function('fetch', 'AbortSignal', '$', 'document', 'wrote', 'showSayings', 'refreshLm', 'drawStatus', src)(fetch, quick, () => ({ hidden: true }), {}, new WeakMap(), none, async () => {}, none);
  await s.refreshHealth();
  assert.deepEqual(s.now(), { health: null, silent: false, askedHealth: false }, 'the screen stays as it was: "Starting..."');
});
