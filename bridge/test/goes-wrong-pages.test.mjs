// The two pages when things go wrong around them: CanUEven is gone and another program answers at its address, or
// CanUEven stops answering at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runPage, framesOf, drawn, mic, LIST } from './page.mjs';
import { shortText } from '../glasses/card.js';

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
    assert.match(r.elements.lens.textContent, /^No connection\./, what); assert.match(r.elements.st.textContent, /^Can't reach the computer\./, what);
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

// ---- the network is cut for some seconds while a question is asked ----
const LONG = "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi?";
const AWAY = 'No connection.\nTap to try again.', BACK = 'Connected again.\nYour question was not answered. If it was an order, it may be done: look first.\nTap to ask.';
const ok = { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false } };
/** The page with a question asked aloud, and helpers for the steps: cut() and back() are the network, ask() a question. */
const network = (steps, more = {}) => runPage({ recheckMs: 100, readMs: 300, ...more, steps: `async (page) => {
  const AWAY = ${JSON.stringify(AWAY)}, BACK = ${JSON.stringify(BACK)}, ok = ${JSON.stringify(ok)}, lens = () => document.getElementById('lens').textContent;
  const cut = () => { page.opts.ask = 'refuse'; page.opts.health = [{ down: true }]; }, back = (say = ok) => { delete page.opts.ask; page.opts.health = [{ say: { ...say, stt: page.opts.stt ?? say.stt } }]; };
  const ask = async () => { const n = page.asked().length; page.tap(); await page.until('listening', () => /^(?:Listening|正在[听聽])/.test(lens())); page.audio([1, 2, 3]); page.tap(); await page.until('sent', () => page.asked().length > n); };
  const is = (what, want) => { if (lens() !== want) throw new Error(what + ': ' + JSON.stringify(lens())); };
  await page.until('ready', () => /ready|就绪|就緒/.test(lens())); await (${steps})({ page, cut, back, ask, is, lens, AWAY, BACK });
}` });

test('a question that met no network: short on the glasses, long on the phone, and "Connected again" by itself once it is back', async () => {
  const r = await network(async ({ page, cut, back, ask, is, lens, AWAY, BACK }) => {
    cut(); await ask(); await page.until('no connection', () => lens() === AWAY);
    await page.wait(500); is('it stays while there is none', AWAY);
    if (!/Is the app running there/.test(document.getElementById('st').textContent)) throw new Error('the phone says why: ' + document.getElementById('st').textContent);
    const sent = page.asked().length; back();
    await page.until('connected again', () => lens() === BACK); await page.wait(400); is('and stays', BACK);
    if (page.asked().length !== sent) throw new Error('nothing is sent again by itself');
    await ask(); await page.until('the answer', () => /Four\./.test(lens()));
  });
  assert.deepEqual(drawn(r).slice(-5), [AWAY, BACK, 'Listening...\nTap to send.', 'Thinking...', 'Q: what is two plus two\n\nFour.']);
  assert.ok(r.logs.some((l) => l[1] === `error: ${LONG}`), 'the console keeps its note');
});

test('one request that is lost, with the computer still there: the message can be read before "Connected again" takes its place', async () => {
  await network(async ({ page, ask, is, lens, AWAY, BACK }) => {
    page.opts.ask = 'refuse'; await ask(); await page.until('no connection', () => lens() === AWAY);
    await page.wait(150); is('not gone at once', AWAY); await page.until('connected again', () => lens() === BACK);
  }, { readMs: 1500 });
});

test('a check that got through and could not be shown is not the last one for long: the sign of life is not waited for', async () => {
  // the microphone takes longer to go off than the check takes; the app comes to the front just after the network is back; "New conversation" was what got lost
  await network(async ({ page, ask, lens, AWAY, BACK }) => { page.opts.ask = 'refuse'; await ask(); await page.until('no connection', () => lens() === AWAY); await page.until('back', () => lens() === BACK); }, { offDelayMs: 500 });
  await network(async ({ page, cut, back, ask, lens, AWAY, BACK }) => { cut(); await ask(); await page.until('no connection', () => lens() === AWAY); await page.wait(400); back(); page.foregroundEnter(); await page.until('back', () => lens() === BACK); }, { recheckMs: 700 });
  await network(async ({ page, lens }) => {
    const real = globalThis.fetch; globalThis.fetch = (route, init) => (String(route) === 'reset' ? Promise.reject(new TypeError('Failed to fetch')) : real(route, init));
    page.menu(5); await page.until('no connection', () => lens() === 'No connection.'); await page.until('back', () => lens() === 'Connected again.\nTap to ask.');
  });
});

test('a check that was asked before the network went does not say "Connected again"', async () => {
  await network(async ({ page, cut, ask, is, lens, AWAY }) => {
    page.opts.health = [{ after: 350 }]; await page.wait(120); cut(); page.opts.health = [{ after: 60000 }]; await ask();
    await page.until('no connection', () => lens() === AWAY); await page.wait(900); is('nobody has heard of the computer since', AWAY);
  }, { beatMs: 100 });
});

test('the computer is back and something else is in the way: that is said, and "Tap to ask" never stands there when a tap cannot ask', async () => {
  for (const [say, want] of [
    [{ ...ok, ok: false, stt: { ok: false, error: 'Hearing is made up.' } }, 'Not ready: Hearing is made up.'],
    [{ ...ok, ok: false, llm: { ok: false, error: 'LM Studio is not running.' } }, 'Not ready: LM Studio is not running.'],
  ]) {
    const r = await network(async ({ page, cut, back, ask, is, lens, AWAY, BACK }) => {
      const [say, want] = page.opts.other;
      cut(); await ask(); await page.until('no connection', () => lens() === AWAY); back(say); await page.until('the reason', () => lens() === want);
      back(); await page.until('ready', () => /Local AI ready/.test(lens()));
      cut(); await ask(); await page.until('no connection', () => lens() === AWAY); back(); await page.until('back', () => lens() === BACK);
      back(say); await page.until('the reason, later', () => lens() === want);
    }, { other: [say, want], beatMs: 100 });
    assert.equal(drawn(r).filter((s) => s === BACK).length, 1);
  }
  // a model that is loading is not in the way
  await network(async ({ page, cut, back, ask, lens, AWAY, BACK }) => {
    cut(); await ask(); await page.until('no connection', () => lens() === AWAY); back(page.opts.other); await page.until('back', () => lens() === BACK);
  }, { other: { ...ok, llm: { ...ok.llm, loading: true } } });
  // nor is it that no AI is chosen yet: hearing works, a tap records and is answered
  const noAi = await network(async ({ page, cut, back, ask, is, lens, AWAY, BACK }) => {
    cut(); await ask(); await page.until('no connection', () => lens() === AWAY); back(page.opts.other); await page.until('back', () => lens() === BACK); await page.wait(400); is('and stays', BACK);
    if (document.getElementById('st').textContent !== 'No AI chosen yet.') throw new Error('the phone says it: ' + document.getElementById('st').textContent);
    await ask(); await page.until('the answer', () => /Four\./.test(lens()));
  }, { other: { ...ok, ok: false, llm: { ok: false, error: 'No AI chosen yet.', none: { en: 'x', zh: '还没有选择 AI。' } } }, beatMs: 100 });
  assert.ok(!drawn(noAi).some((s) => /^Not ready/.test(s)), 'the wrong thing is not blamed');
  // the code has ended meanwhile: the way out is another one
  await network(async ({ page, cut, ask, lens, AWAY }) => {
    cut(); await ask(); await page.until('no connection', () => lens() === AWAY); page.opts.health = [{ oldCode: true }]; await page.until('old', () => /^Not ready: This code is old\./.test(lens()));
  });
});

test('"No connection" and "Connected again" are not the first screen: a tap tries, a swipe down opens nothing, a double tap goes there', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const words = { away: shortText(lang, 'noConnection'), back: shortText(lang, 'connected') }, stt = { ok: true, languages: [lang === 'en' ? 'en' : 'zh'], chinese: lang === 'zh-Hant' ? 'traditional' : 'simplified' };
    const r = await network(async ({ page, cut, back, ask, is, lens }) => {
      const { away, back: again } = page.opts.other, asks = () => page.sent('ask');
      cut(); await ask(); await page.until('no connection', () => lens() === away);
      let n = asks(); page.swipeDown(); await page.wait(150); is('a swipe down', away);
      page.tap(); await page.until('a tap says what is in the way', () => /Nothing was recorded\.|没有录音。|沒有錄音。/.test(lens())); page.doubleTap(); await page.wait(100);
      if (page.calls('shutDownPageContainer').length) throw new Error('left'); if (asks() !== n) throw new Error('asked');
      back(); await page.until('ready', () => /ready|就绪|就緒/.test(lens()) && !/Not|还没有|還沒有/.test(lens()));
      cut(); await ask(); await page.until('no connection', () => lens() === away); page.doubleTap(); await page.until('the first screen', () => /^(?:Not ready|还没有就绪|還沒有就緒)/.test(lens()));
      back(); await page.until('ready', () => /ready|就绪|就緒/.test(lens()) && !/Not|还没有|還沒有/.test(lens()));
      cut(); await ask(); await page.until('no connection', () => lens() === away); back(); await page.until('connected again', () => lens() === again);
      n = asks(); page.swipeDown(); await page.wait(1200); is('a swipe down', again); if (asks() !== n) throw new Error('the apps were asked for');
      page.doubleTap(); await page.until('ready', () => /ready|就绪|就緒/.test(lens())); if (page.calls('shutDownPageContainer').length) throw new Error('left');
    }, { other: words, phoneLang: { en: 'en-US', zh: 'zh-CN', 'zh-Hant': 'zh-TW' }[lang], stt, health: [{ say: { ...ok, stt } }] });
    assert.ok(drawn(r).includes(words.back), lang);
  }
});

test('the last answer is still there after both messages, and the bottom line says so', async () => {
  for (const paints of [false, true]) await network(async ({ page, cut, back, ask, is, lens, AWAY, BACK }) => {
    const bottom = () => page.all.filter((c) => c.method === 'rebuildPageContainer' || c.data?.containerName === 'bottom').map((c) => c.data.content ?? c.data.textObject.find((t) => t.containerName === 'bottom')?.content).at(-1), four = /Four\./;
    await ask(); await page.until('answer 1', () => four.test(lens()));
    cut(); await ask(); await page.until('no connection', () => lens() === AWAY); await page.until('the line', () => /Up: last answer/.test(bottom()));
    await page.until('drawn', () => !document.getElementById('s').disabled); page.swipeUp(); await page.until('answer 2', () => four.test(lens())); await page.wait(500); if (!four.test(lens())) throw new Error('an answer that is read is not covered');
    back(); await page.wait(500); if (!four.test(lens())) throw new Error('nor by the news');
    cut(); await ask(); await page.until('no connection', () => lens() === AWAY); back(); await page.until('back', () => lens() === BACK); await page.until('the line', () => /Up: last answer/.test(bottom()));
    page.swipeUp(); await page.until('answer 3', () => four.test(lens()));
    // "shorter" from the menu: a tap does not try that again, and the question had its answer
    cut(); page.menu(1); await page.until('no connection', () => lens() === 'No connection.'); if (!/Up: /.test(bottom())) throw new Error(bottom());
    back(); await page.until('back', () => lens() === 'Connected again.\nTap to ask.'); page.swipeUp(); await page.until('answer 4', () => four.test(lens()));
  }, { paints, answer: { heard: 'what is two plus two', reply: 'Four.', turn: 't1' } });
});

test('every other message stays until it is touched, and nothing that is open is covered', async () => {
  const other = [[{ ask: 'drop' }, /^Can't reach the computer\. It may have been done: look/], [{ ask: 'hang', askMs: 200 }, /^The computer took too long to answer\./]];
  for (const [more, want] of other) {
    const r = await network(async ({ page, lens }) => {
      page.tap(); await page.until('listening', () => /^Listening/.test(lens())); page.audio([1]); page.tap(); await page.until('the problem', () => /Tap to try again\.$|say it again\.\nTap to talk\.$/.test(lens())); await page.wait(700);
    }, { ...more, beatMs: 100 });
    assert.match(r.elements.lens.textContent, want);
  }
  // the microphone, a list that was opened and the closed screen, with the message behind them
  const r = await network(async ({ page, cut, back, ask, lens, AWAY, BACK }) => {
    cut(); await ask(); await page.until('no connection', () => lens() === AWAY); page.opts.health = [{ after: 200 }]; delete page.opts.ask;
    await page.until('heard of again', () => page.opts.health && lens() !== AWAY); page.tap(); await page.until('listening', () => /^Listening/.test(lens())); await page.wait(500); if (!/^Listening/.test(lens())) throw new Error(lens());
    page.audio([1]); page.tap(); await page.until('the list', () => /milk/.test(lens())); await page.wait(500); if (!/milk/.test(lens())) throw new Error(lens());
  }, { tool: LIST, beatMs: 100 });
  assert.deepEqual(mic(r).at(-1), false);
});

test('a new conversation that could not be begun says it as short, and a timer that rings covers either message and gives it back', async () => {
  await network(async ({ page, cut, back, ask, is, lens, AWAY, BACK }) => {
    const real = globalThis.fetch; let gone = true; globalThis.fetch = (route, init) => (gone && String(route) === 'reset' ? Promise.reject(new TypeError('Failed to fetch')) : real(route, init));
    page.menu(5); await page.until('no connection', () => lens() === 'No connection.'); await page.until('connected again', () => lens() === 'Connected again.\nTap to ask.'); gone = false;
    await ask(); await page.until('the timer', () => /tea/i.test(lens())); page.doubleTap(); await page.until('home', () => /Local AI ready/.test(lens()));
    delete page.opts.tool; cut(); await ask(); await page.until('no connection', () => lens() === AWAY);
    await page.wait(2500); await page.until('it rings', () => /tea/i.test(lens())); back(); await page.wait(600); if (!/tea/i.test(lens())) throw new Error('a timer that rings is not covered: ' + lens());
    page.tap(); await page.until('connected again', () => lens() === BACK);
  }, { beatMs: 100, tool: { kind: 'timer', do: 'start', seconds: 4, label: 'tea', lang: 'en' } });
});

test('a plain browser has nothing to tap: the page says both without it', async () => {
  const r = await runPage({ evenApp: false, recheckMs: 100, readMs: 300, ask: 'refuse', steps: async (page) => {
    const lens = () => document.getElementById('lens').textContent;
    await window.askText('hello'); if (lens() !== 'No connection.') throw new Error(lens());
    if (!/Is the app running there/.test(document.getElementById('st').textContent)) throw new Error('the long words');
    await page.until('back', () => lens() === 'Connected again.\nYour question was not answered. If it was an order, it may be done: look first.');
  } });
  assert.equal(r.elements.st.textContent, 'Ready.');
});
