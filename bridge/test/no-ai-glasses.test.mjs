// With no AI (none chosen, or LM Studio closed) the glasses still hear: what needs no AI is done, and what needs one gets
// one plain line with what to do and two things that work now. Where none is chosen yet, or LM Studio's server was not on since the
// page was opened, the first screen is the ordinary one, with a word about what is missing: not a fault message.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { runPage, mic, drawn } from './page.mjs';
import { dayPicture, firstPicture, homePicture } from '../glasses/voice.js';
import { makeFirst } from '../glasses/touch.js';
import { pixelsOf, widthOf, wrap, LINE_WIDTH, LINES } from '../glasses/text.js';
import { together } from './fixtures/together.mjs';
import { failure } from '../panel/builder.js';
import { ZH } from '../panel/screens.js';
import { nobodyFor, notBuilt, apartFrom, apartWhy } from '../builder/model.mjs';

const tools = () => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ about: null, has: ['app'], timers: [] })).toString('base64') } });
const NONE = { env: { LLM_URL: 'http://127.0.0.1:1/v1' } };

test('a question from the glasses with no AI: one plain line, and the two things it names work', async (t) => {
  const w = await watched(t, NONE);
  const last = async (text) => { const r = await w.post(`ask-text?stream=live&zone=UTC`, { text }, { headers: { 'Content-Type': 'application/json', ...tools().headers } }); return r.text.trim().split('\n').map((l) => JSON.parse(l)).at(-1); };
  for (const [asked, line, timer, list] of [
    ['why is the sky blue?', /That needs an AI, and none is chosen yet[\s\S]*Home[\s\S]*These work now/, 'set a timer for 5 minutes', 'what time is it'],
    ['天空为什么是蓝色的？', /这个问题要用 AI[\s\S]*主页[\s\S]*现在可以说/, '定一个5分钟的计时器', '现在几点'],
  ]) {
    const got = await last(asked);
    assert.equal(got.noAi, true, asked);
    assert.match(got.error, line);
    assert.ok(got.error.includes(timer) && got.error.includes(list), got.error);
    assert.equal((await last(timer)).tool?.kind, 'timer', timer);
    assert.match((await last(list)).reply, /\d/, list);                  // the second: the time, with no AI
  }
  // a list that the AI would write gets the same line
  assert.equal((await last('make a shopping list')).noAi, true);
  const typed = JSON.parse((await w.post('ask-text', { text: 'why is the sky blue?' }, { headers: { 'Content-Type': 'application/json' } })).text);
  assert.match(typed.error, /^No AI is chosen/);      // not the glasses: as before
});

test('glasses: with no AI a tap records, and the line stands under what was heard', async () => {
  const none = { ok: false, llm: { ok: false, code: 'unreachable', error: 'No AI is chosen yet.' }, stt: { ok: true }, workIq: { on: false } };
  const r = await runPage({ recheckMs: 60000, health: [{ say: none }], steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
    page.doubleTap(); await page.wait(100);
  } });
  assert.ok(mic(r).includes(true));
  const deaf = await runPage({ recheckMs: 60000, health: [{ say: { ...none, stt: { ok: false, error: 'Made up.' } } }], steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
    page.tap(); await page.until('told', () => page.drawn().at(-1).endsWith('Nothing was recorded.'));
  } });
  assert.ok(!mic(deaf).includes(true));
});

test('glasses: what is recorded while the AI does not work goes no further than this computer', async () => {
  const state = (llm) => ({ ok: false, llm: { ok: false, error: 'Made up.', code: 'token', ...llm }, stt: { ok: true }, workIq: { on: false } });
  for (const [llm, records] of [[{ at: 'here' }, true], [{ at: 'network' }, false], [{ at: 'internet' }, false], [{ cloud: true }, false], [{ cloud: true, code: 'unreachable' }, false]]) {
    const r = await runPage({ recheckMs: 60000, health: [{ say: state(llm) }, { say: state(llm) }, { say: state(llm) }], steps: async (page) => {
      await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
      page.tap(); await page.until('answered the tap', () => /^Listening|Nothing was recorded\.$/.test(page.drawn().at(-1)));
      page.doubleTap(); await page.wait(100);
    } });
    assert.equal(mic(r).includes(true), records, JSON.stringify(llm));
  }
});

// ---- no AI is chosen yet: the first screen ----
const NO_AI = { ok: false, llm: { ok: false, at: 'here', code: 'unreachable', error: 'No AI is chosen yet. Open Home and choose where the answers come from.', none: { zh: '还没有选择 AI。请打开“主页”，选择由谁来回答。', 'zh-Hant': '還沒有選擇 AI。請打開「主頁」，選擇由誰來回答。' } }, stt: { ok: true }, workIq: { on: false } };
const FAULT = /Not ready|No AI is chosen|没有选择 AI|沒有選擇 AI/;
const HAS = JSON.stringify({ say: { ok: true, llm: { ok: true, model: 'x', cloud: false }, stt: { ok: true }, workIq: { on: false } } }), NONE_YET = JSON.stringify({ say: NO_AI });
const quick = { recheckMs: 100, beatMs: 100, health: [{ say: NO_AI }] };

test('glasses: with no AI chosen the first screen is the ordinary one; it becomes ready, and back, by itself', async () => {
  const r = await runPage({ ...quick, do: { day: { pieces: [], calendars: [], now: 1, missing: [] } }, steps: `async (page) => {
    const is = (words) => () => page.last().startsWith(words), home = 'No AI yet. Choose one in CanUEven on the computer.', bottom = (want) => { if (page.screen().bottom !== want) throw new Error(page.screen().bottom); };
    await page.until('the first screen', is(home)); bottom('Tap: talk   Down: apps');
    const count = page.drawn().length; await page.wait(1300); if (page.drawn().length !== count) throw new Error('drawn again: ' + page.last());
    page.tap(); await page.until('listening', is('Listening')); page.doubleTap(); await page.until('home', is(home));
    page.opts.health = [${HAS}]; await page.until('ready', () => page.last() === 'Local AI ready.\\nTap to talk.'); if (document.getElementById('st').textContent !== 'Ready.') throw new Error(document.getElementById('st').textContent);
    page.opts.health = [${NONE_YET}]; await page.until('gone again', is(home));
    page.opts.health = [{ notRunning: true }]; await page.until('LM Studio closed', is('Not ready: LM Studio is not running.'));
    page.opts.health = [${NONE_YET}]; await page.until('none again', is(home));
    page.opts.health = [{ down: true }]; await page.until('no connection', is("Not ready: Can't reach the computer."));
    page.opts.health = [${NONE_YET}]; await page.until('there again', is(home)); bottom('Tap: talk   Down: apps');
    page.doubleTap(); await page.until('asked to leave', () => page.calls('shutDownPageContainer').length === 1); }` });
  assert.doesNotMatch(drawn(r).join('\n'), /No AI is chosen/, 'also not for a moment');
  assert.ok(mic(r).includes(true));
});

test('glasses: with no AI chosen a swipe down shows the apps, and with a timer opens that; both lead back', async () => {
  const r = await runPage({ ...quick, tool: { kind: 'timer', do: 'start', seconds: 1500, label: 'tea', lang: 'en' }, steps: async (page) => {
    const home = () => page.last().endsWith('No AI yet. Choose one in CanUEven on the computer.');
    await page.until('the first screen', home); page.swipeDown();
    await page.until('asked for the apps', () => page.fetched('ask-text')); await page.until('the timer (the stand-in\'s answer)', () => /^Tea/.test(page.last()));
    page.doubleTap(); await page.until('home, with the timer', () => /Tea: up at/.test(page.last()) && home());
    page.swipeDown(); await page.until('the timer again', () => /^Tea/.test(page.last())); page.doubleTap(); await page.until('home again', home);
  } });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask')).map((f) => JSON.parse(f.body).text), ['show my apps']);
});

test('glasses: someone new and with no AI is shown a first thing to say that works without one, in their language', async () => {
  for (const [stt, no, say, ask] of [[{}, /^No AI yet\. Choose one in CanUEven on the computer\./, 'Say: Set a timer for five minutes', 'sky blue'],
    [{ languages: ['zh'] }, /^还没有 AI。请在电脑上的 CanUEven 里选择一个。/, '说：定一个五分钟的计时器', '天空为什么'], [{ languages: ['zh'], chinese: 'traditional' }, /^還沒有 AI。請在電腦上的 CanUEven 裡選擇一個。/, '說：定一個五分鐘的計時器', '天空為什麼']]) {
    const none = { ...NO_AI, stt: { ok: true, ...stt } }, chosen = JSON.stringify({ say: { ...JSON.parse(HAS).say, stt: none.stt } });
    const r = await runPage({ ...quick, health: [{ say: none }], store: '', steps: `async (page) => {
      await page.until('the first screen', () => page.last()?.includes(${JSON.stringify(say)})); page.swipeDown(); await page.wait(1200);
      page.tap(); await page.until('listening', () => /^(?:Listening|正在听|正在聽)/.test(page.last())); if (!page.last().includes(${JSON.stringify(say)})) throw new Error(page.last());
      page.doubleTap(); await page.until('back', () => page.last().includes('CanUEven') && page.last().includes(${JSON.stringify(say)}));
      page.opts.health = [${chosen}]; await page.until('chosen', () => page.last().includes(${JSON.stringify(ask)}) && !page.last().includes(${JSON.stringify(say)})); }` });
    assert.match(drawn(r)[0], no); assert.doesNotMatch(drawn(r).join('\n'), FAULT); assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask')), []);
  }
  // a tap before the computer has said anything: nobody knows yet whether there is an AI, and the sentence stays while it listens
  await runPage({ ...quick, health: [{ after: 1000, say: NO_AI }], store: '', whileStarting: true, steps: async (page) => {
    await page.wait(200); page.tap(); await page.until('listening', () => /^Listening/.test(page.last()));
    await page.until('the computer said it', () => /^No AI is chosen yet/.test(document.getElementById('st').textContent));
    if (!page.last().includes('Say: Set a timer for five minutes')) throw new Error(page.last());
  } });
  // drawn: the same words are on the phone
  const r = await runPage({ ...quick, store: '', paints: true, steps: async (page) => { await page.until('a picture', () => page.calls('updateImageRawData').length > 0); if (!/Choose one in CanUEven on the computer/.test(document.getElementById('lens').textContent)) throw new Error(document.getElementById('lens').textContent); } });
  assert.doesNotMatch(drawn(r).join('\n'), FAULT);
});

test('with no AI chosen, another language on the phone page changes the first screen; without glasses the page says it too', async () => {
  const none = { ...NO_AI, stt: { ok: true, languages: ['en', 'zh'] } };
  const r = await runPage({ ...quick, health: [{ say: none }], steps: async (page) => {
    await page.until('English', () => page.last() === 'No AI yet. Choose one in CanUEven on the computer.');
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'zh-CN', languages: ['zh-CN'] } });
    dispatchEvent(new CustomEvent('page-language')); await page.until('Chinese', () => /^还没有 AI。/.test(page.last()));
  } });
  const phone = await runPage({ ...quick, evenApp: false, steps: async (page) => { await page.until('said', () => /^No AI yet/.test(document.getElementById('lens').textContent)); } });
  assert.doesNotMatch(drawn(r).join('\n'), FAULT); assert.equal(phone.elements.lens.textContent, 'No AI yet. Choose one in CanUEven on the computer.');
});

test('glasses: with no AI chosen, what cannot be heard or may not be sent is still said first', async () => {
  for (const more of [{ stt: { ok: false, error: 'Made up.' } }, { workIq: { on: true, needsEncryption: true } }]) {
    const r = await runPage({ ...quick, health: [{ say: { ...NO_AI, ...more } }], steps: async (page) => {
      await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: ')); await page.wait(1200); page.swipeDown(); await page.wait(100);
      page.tap(); await page.until('told', () => page.drawn().at(-1).endsWith('Nothing was recorded.'));
    } });
    assert.ok(!mic(r).includes(true)); assert.doesNotMatch(drawn(r).join('\n'), /No AI yet/); assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask')), []);
  }
});

// ---- LM Studio is here, and its server is off: the first screen ----
const PRESS = "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen, or open LM Studio and switch the server on in its Developer tab.";
const STARTS = 'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.';
const lmOff = (llm = {}, more = {}) => ({ say: { ok: false, llm: { ok: false, cloud: false, at: 'here', code: 'unreachable', error: PRESS, ...llm }, stt: { ok: true }, workIq: { on: false }, ...more } });
const START_IT = ["Start LM Studio's server on the computer", '请在电脑上启动 LM Studio 的服务器', '請在電腦上啟動 LM Studio 的伺服器'];

test("glasses: with LM Studio's server off the first screen is the ordinary one and says what to start; from there to starting to ready nothing wrong is shown", async () => {
  const r = await runPage({ ...quick, health: [lmOff()], steps: `async (page) => {
    const is = (words) => () => page.last().startsWith(words), home = ${JSON.stringify(START_IT[0])}, bottom = (want) => { if (page.screen().bottom !== want) throw new Error(page.screen().bottom); };
    await page.until('the first screen', is(home)); bottom('Tap: talk   Down: apps');
    const count = page.drawn().length; await page.wait(1300); if (page.drawn().length !== count) throw new Error('drawn again: ' + page.last());
    page.tap(); await page.until('listening', is('Listening')); page.doubleTap(); await page.until('home', is(home));
    page.opts.health = [${JSON.stringify(lmOff({ starting: true, error: STARTS }))}]; await page.until('starting', is('Not ready: LM Studio is starting'));
    page.opts.health = [${JSON.stringify(lmOff())}]; await page.until('the start failed', is(home));
    page.opts.health = [${JSON.stringify(lmOff({ starting: true, error: STARTS }))}]; await page.until('starting again', is('Not ready: LM Studio is starting'));
    page.opts.health = [${HAS}]; await page.until('ready', () => page.last() === 'Local AI ready.\\nTap to talk.');
    page.opts.health = [${JSON.stringify(lmOff())}]; await page.until('it was there and went away', is("Not ready: LM Studio's server isn't answering")); }` });
  const seen = drawn(r).map((text) => text.split('\n')[0]), at = `${START_IT[0]}.`, wait = `Not ready: ${STARTS}`;
  assert.deepEqual(seen.filter((text) => !/^(?:Starting|Listening)/.test(text)), [at, at, wait, at, wait, 'Local AI ready.', `Not ready: ${PRESS}`]);
  assert.ok(mic(r).includes(true));
});

test("glasses: with LM Studio's server off a swipe down asks for the apps, and someone new is told a first thing to say that works, in their language", async () => {
  const r = await runPage({ ...quick, health: [lmOff()], steps: async (page) => { await page.until('the first screen', () => /^Start LM/.test(page.last())); page.swipeDown(); await page.until('asked for the apps', () => page.fetched('ask-text')); } });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask')).map((f) => JSON.parse(f.body).text), ['show my apps']);
  for (const [i, stt, say] of [[0, {}, 'Say: Set a timer for five minutes'], [1, { languages: ['zh'] }, '说：定一个五分钟的计时器'], [2, { languages: ['zh'], chinese: 'traditional' }, '說：定一個五分鐘的計時器']]) for (const paints of [false, true]) {
    const one = await runPage({ ...quick, health: [lmOff({}, { stt: { ok: true, ...stt } })], store: '', paints, steps: `async (page) => {
      const lens = () => document.getElementById('lens').textContent;
      await page.until('the first screen', () => lens().includes(${JSON.stringify(say)})); if (!lens().startsWith(${JSON.stringify(START_IT[i])})) throw new Error(lens());
      page.tap(); await page.until('listening', () => /^(?:Listening|正在听|正在聽)/.test(lens())); if (!lens().includes(${JSON.stringify(say.replace(/^.*?[:：] ?/, ''))})) throw new Error(lens()); }` });
    assert.doesNotMatch(drawn(one).join('\n'), /Not ready|还没有就绪|還沒有就緒|No AI yet/);
  }
});

test("phone page: its status line says the same as the first screen when what is missing changes, whichever check hears of it", async () => {
  const day = { pieces: [{ from: 'c', kind: 'meeting', title: 'Talk', start: Date.now() + 40 * 60000, end: Date.now() + 70 * 60000 }], calendars: [{ id: 'c', readAt: Date.now() }], now: Date.now(), missing: [] };
  const off = JSON.stringify(lmOff());
  await runPage({ ...quick, do: { day }, steps: `async (page) => {
    const both = (what, top, line) => page.until(what, () => page.last().includes(top) && document.getElementById('st').textContent.includes(line) && document.getElementById('say').textContent.includes(top));
    await page.until('the day', () => /Talk/.test(page.last()) && /No AI yet/.test(page.last()));
    page.opts.health = [${off}]; await both('LM Studio was installed', ${JSON.stringify(START_IT[0])}, 'Press Start LM Studio');
    page.opts.health = [{ down: true }]; await both('the computer went away', 'No connection to the computer', "Can't reach the computer"); }` });
  // the glasses are put on again: that check comes between two of the others
  await runPage({ ...quick, recheckMs: 60000, beatMs: 60000, steps: `async (page) => {
    const both = (what, top, line) => page.until(what, () => page.last().includes(top) && document.getElementById('st').textContent.includes(line));
    await page.until('the first screen', () => /^No AI yet/.test(page.last()));
    page.opts.health = [${off}]; page.foregroundEnter(); await both('LM Studio was installed', ${JSON.stringify(START_IT[0])}, 'Press Start LM Studio');
    page.opts.health = [${HAS}]; page.foregroundEnter(); await both('its server is on', 'Local AI ready.', 'Ready.'); }` });
});

test("glasses: every other reason is said as before: starting, no model, a token, a cloud service, another computer, hearing, Work IQ", async () => {
  for (const h of [lmOff({ starting: true, error: STARTS }), lmOff({ code: 'no model', error: 'Made up.' }), lmOff({ code: 'token', error: 'Made up.' }), lmOff({ code: undefined, error: 'Made up.' }), lmOff({ cloud: true, at: undefined, error: 'Made up.' }),
    lmOff({ at: 'network', error: 'Made up.' }), lmOff({ at: 'example.com', error: 'Made up.' }), lmOff({}, { stt: { ok: false, error: 'Made up.' } }), lmOff({}, { workIq: { on: true, needsEncryption: true } })]) {
    const r = await runPage({ ...quick, health: [h], steps: async (page) => { await page.until('not ready', () => page.last().startsWith('Not ready: ')); await page.wait(1200); } });
    assert.deepEqual(drawn(r), [`Not ready: ${h.say.llm.error}`], JSON.stringify(h.say));
  }
});

// ---- the AI was there and goes away while something of the wearer's own is on the first screen ----
const TEA = { kind: 'timer', do: 'start', seconds: 1500, label: 'tea', lang: 'en' };
/** Ready, a timer is started aloud, and the first screen shows it; then the steps, with gone(...) for what the computer says from now on. */
const withTea = (steps, more = {}) => runPage({ ...quick, tool: TEA, has: JSON.parse(HAS).say, health: [JSON.parse(HAS)], ...more, steps: `async (page) => {
  const { has } = page.opts, lens = () => document.getElementById('lens').textContent, gone = (say) => { page.opts.health = [{ say }]; };
  await page.until('ready', () => /Local AI ready/.test(lens())); page.tap(); await page.until('listening', () => /^Listening/.test(lens())); page.audio([1, 2, 3]); page.tap();
  await page.until('the timer', () => /^Tea/.test(lens())); page.doubleTap(); await page.until('the first screen', () => /Tea: up at/.test(lens()) && /Local AI ready/.test(lens())); page.opts.tool = null;
  await (${steps})({ page, lens, gone, has }); }` });

test('glasses: when the AI goes away, a timer stays on the first screen with one line about it, a swipe down opens it, and a tap still brings the reason', async () => {
  const START = `${START_IT[0]}.`, STARTING = 'The AI is starting. This can take a minute.', NOT = 'The AI is not ready. CanUEven on the computer says why.', why = { error: 'Made up.' };
  for (const [name, h, line, listens] of [['LM Studio was quit', lmOff(), START, true], ['its server is starting', lmOff({ starting: true, error: STARTS }), STARTING, true], ['the model is loading', { say: { ...JSON.parse(HAS).say, llm: { ok: true, model: 'x', loading: true } } }, STARTING, true],
    ['no model any more', lmOff({ code: 'model gone', ...why }), NOT, true], ['a refused token', lmOff({ code: 'token', ...why }), NOT, true], ['no credit', lmOff({ code: 'no credit', cloud: true, at: undefined, ...why }), NOT, true],
    ['a cloud service is silent', lmOff({ cloud: true, at: undefined, ...why }), NOT, false], ['a refused key', lmOff({ code: 'token', cloud: true, at: undefined, ...why }), NOT, false], ['another computer', lmOff({ at: 'network', ...why }), NOT, false]]) {
    await withTea(async ({ page, lens, gone, has }) => {
      const { h, line, listens } = page.opts, home = () => /^Tea: up at [^\n]*\n\n/.test(lens()) && lens().endsWith(`\n\n${line}`), bottom = listens ? 'Tap: talk   Down: open' : 'Down: open';
      gone(h.say); await page.until(`the timer and ${line}`, home); if (page.screen().bottom !== bottom) throw new Error(page.screen().bottom);
      const count = page.drawn().length; await page.wait(1300); if (!home() || page.drawn().length > count + 1) throw new Error('drawn again: ' + lens());
      page.swipeDown(); await page.until('the timer is open', () => /^Tea\n/.test(lens())); page.doubleTap(); await page.until('back', home);
      page.tap(); await page.until('answered the tap', () => (listens ? /^Listening/ : /^Not ready: Made up\.\nNothing was recorded\.$/).test(lens()));
      if (!listens) { await page.wait(1300); if (!/Nothing was recorded\.$/.test(lens())) throw new Error('the reason could not be read: ' + lens()); }
      page.doubleTap(); await page.until('back again', home); gone(has); await page.until('ready', () => /Tea: up at/.test(lens()) && /Local AI ready/.test(lens()));
    }, { h, line, listens }).catch((e) => { throw new Error(`${name}: ${e.message}`); });
  }
  // hearing, and Work IQ over an open line, are still said in full
  for (const [more, said] of [[{ ok: false, stt: { ok: false, error: 'Made up.' } }, 'Not ready: Made up.'], [{ workIq: { on: true, needsEncryption: true } }, 'Work IQ is on, and this connection is not encrypted.']])
    await withTea(async ({ page, lens, gone, has }) => { gone({ ...has, ...page.opts.more }); await page.until('in full', () => lens().startsWith(page.opts.said)); await page.wait(1300); if (/Tea/.test(lens())) throw new Error(lens()); }, { more, said });
});

test('glasses: an answer that says the same words as the first screen without an AI, or without the computer, stays to be read', async () => {
  const SAME = ["Start LM Studio's server on the computer.", 'No AI yet. Choose one in CanUEven on the computer.', 'No connection to the computer.', '请在电脑上启动 LM Studio 的服务器。', '還沒有 AI。請在電腦上的 CanUEven 裡選擇一個。', '現在連不上電腦。'];
  for (const paints of [false, true]) for (const words of SAME) {
    const reply = `Do this first. ${words} Then ask again.`;
    const r = await runPage({ ...quick, paints, words, health: [HAS].map(JSON.parse), asks: [[[{ heard: 'what do I do', turn: 't', lang: 'en' }], [{ done: true, heard: 'what do I do', reply, turn: 't', lang: 'en' }]]], steps: async (page) => {
      const lens = () => document.getElementById('lens').textContent, there = () => lens().includes(page.opts.words);
      await page.until('ready', () => /ready/.test(lens())); page.tap(); await page.until('listening', () => /^Listening/.test(lens())); page.audio([1]); page.tap();
      await page.until('the answer', there); await page.wait(500); if (!there()) throw new Error('wiped: ' + lens());
    } });
    assert.equal(r.failed, null, words);
  }
});

test('while a timer keeps its place, the line on the phone says the reason of now, not the first one', async () => {
  const say = (llm, ok = false) => ({ say: { ok, llm: { ok, model: 'x', cloud: false, at: 'here', ...llm }, stt: { ok: true }, workIq: { on: false } } }), far = { cloud: true, at: undefined };
  for (const [one, two, want] of [[say({ ...far, code: 'token', error: 'The key was refused.' }), say({ ...far, code: 'no credit', error: 'Out of credit.' }), 'Out of credit.'],
    [say({ code: 'no model', error: 'Downloading, 10% done.' }), say({ code: 'no model', error: 'Downloading, 80% done.' }), '80% done.'],
    [say({ code: 'unreachable', starting: true, error: 'LM Studio is starting its server.' }), say({ loading: true }, true), 'The model is loading.']]) {
    const r = await runPage({ recheckMs: 100, beatMs: 100, health: [say({}, true)], one, two, want, tool: { kind: 'timer', do: 'start', seconds: 1500, label: 'tea', lang: 'en' }, steps: async (page) => {
      const lens = () => document.getElementById('lens').textContent, line = () => document.getElementById('st').textContent;
      await page.until('ready', () => /ready/.test(lens())); page.tap(); await page.until('listening', () => /^Listening/.test(lens())); page.audio([1]); page.tap(); await page.until('tea', () => /^Tea/.test(lens())); page.doubleTap(); await page.wait(300);
      page.opts.health = [page.opts.one]; await page.until('the timer and a word about the AI', () => /^Tea[^]*The AI is /.test(lens()));
      page.opts.health = [page.opts.two]; await page.until('the reason of now', () => line().includes(page.opts.want)); if (!/^Tea/.test(lens())) throw new Error(lens());
    } });
    assert.equal(r.failed, null, want);
  }
});

test("the line about LM Studio's server fits, on the first picture and over the clock", () => {
  for (const [i, lang] of ['en', 'zh', 'zh-Hant'].entries()) for (const picture of [firstPicture({ lang, off: 'lm', words: '' }), homePicture({ lang, time: '10:59', off: 'lm', words: '' })]) {
    const line = picture.shapes.find((s) => s.text === START_IT[i]); assert.ok(line, lang);
    assert.ok((pixelsOf(line.text) * line.size) / 18 <= 400, `${lang}: ${(pixelsOf(line.text) * line.size) / 18}`);     // 400: the room it has over the day (day.js)
  }
  // over the day it stands alone: where there is no room for both, the word that a calendar did not answer gives way, never the one about the AI
  const now = new Date(2026, 11, 29, 10, 0).getTime(), top = (more) => dayPicture({ now, pieces: [{ kind: 'reminder', title: 'Call', start: now + 9e6 }], calendar: true, readAt: now, off: 'lm', ...more }).shapes[0].text;
  assert.equal(top({}), START_IT[0]); assert.equal(top({ partly: true }), START_IT[0]);
  // where a tap may still go to a cloud service (no credit left) or to Work IQ, that stays said
  assert.equal(top({ off: 'gone', kind: 1 }), 'Cloud AI   The AI is not ready'); assert.equal(top({ off: 'starts', kind: 2 }), 'Work IQ   The AI is starting'); assert.equal(top({ off: 'gone', kind: 1, partly: true }), 'Cloud AI   The AI is not ready');
  // and "Cloud AI" does not stand there alone, as if it were ready, where a tap records nothing
  assert.equal(top({ off: 'deaf', kind: 1, partly: true }), 'The AI is not ready'); assert.doesNotMatch(top({ off: 'deaf', kind: 1, readAt: now - 20 * 60000 }), /Cloud AI/);
  // the shorter ones stand beside it where both fit, and never run into the clock
  assert.equal(top({ off: 'gone' }), 'The AI is not ready'); assert.equal(top({ off: 'gone', partly: true }), 'The AI is not ready'); assert.equal(top({ off: 'gone', partly: true, lang: 'zh' }), 'AI 还没有就绪   有日历没有回应');
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const off of ['ai', 'lm', 'starts', 'gone', 'deaf']) for (const more of [{}, { partly: true }, { readAt: now - 20 * 60000 }]) { const text = top({ lang, off, ...more }); assert.ok((pixelsOf(text) * 20) / 18 <= 400, text); }
});

test('every sentence the first screen names while no AI is chosen is done without one, and fits', async (t) => {
  const w = await watched(t, NONE), guide = makeFirst({ load: async () => '' }); await guide.start();
  for (const [lang, no] of [['en', 'No AI yet'], ['zh', '还没有 AI'], ['zh-Hant', '還沒有 AI']]) {
    const texts = (picture) => picture.shapes.flatMap((s) => (s.text ? [s.text] : [])), first = texts(firstPicture({ lang, off: 'ai', words: '' }));
    assert.equal(first[0], no); assert.doesNotMatch(first.join(), /sky|天空/);
    const homes = Array.from({ length: 10 }, (_, nth) => texts(homePicture({ lang, time: '10:59', off: 'ai', nth, words: '' })));
    for (const all of homes) { assert.equal(all[0], no); assert.equal(all.length, 3, 'the time, and one thing to say'); }
    const steps = guide.ready(no, lang, false).split('\n'), said = [first.at(-1), ...homes.map((all) => all.at(-1).replace(/^(?:Say: |可以说：|可以說：)/, ''))];
    assert.ok(steps.some((line) => line.endsWith(first.at(-1))), 'the words say the same'); for (const line of steps) assert.ok(widthOf(line) <= LINE_WIDTH, line);
    for (const text of new Set(said)) {
      const r = await w.post('ask-text?stream=live&zone=UTC', { text }, { headers: { 'Content-Type': 'application/json', ...tools().headers } }), got = JSON.parse(r.text.trim().split('\n').at(-1));
      assert.ok(!got.error && got.tool && got.tool.kind !== 'builder', `${lang} "${text}": ${r.text}`);
    }
  }
});

// ---- an AI is there now: "none is chosen yet" goes by itself ----
const NOT_THERE = {
  en: ["That needs an AI, and none is chosen yet: choose one on CanUEven's Home screen on the computer.\nThese work now: “set a timer for 5 minutes”, “what time is it”.",
    "That needs the AI, and it is not answering: on CanUEven's Home screen on the computer, press Start LM Studio's server.\nThese work now: “set a timer for 5 minutes”, “what time is it”.",
    'That needs the AI, and it is not answering: check that it is running on its computer.\nThese work now: “set a timer for 5 minutes”, “what time is it”.'],
  zh: ['这个问题要用 AI，还没有选好：请在电脑上打开 CanUEven 的“主页”选一个。\n现在可以说：“定一个5分钟的计时器”“现在几点”。'],
  'zh-Hant': ['這個問題要用 AI，還沒有選好：請在電腦上打開 CanUEven 的「主頁」選一個。\n現在可以說：「定一個5分鐘的計時器」「現在幾點」。'],
};
const THERE = { en: 'The AI is ready.\nTap to ask.', zh: 'AI 已就绪。\n轻点提问。', 'zh-Hant': 'AI 已就緒。\n輕點提問。' }, TOUCHES = { en: 'Tap: talk   Double tap: close', zh: '轻点：说话   点两下：关闭', 'zh-Hant': '輕點：說話   點兩下：關閉' };
/** A question asked aloud that gets the message no; then the steps, with ask() for another one and health(...) for what the computer says from now on. */
const noAnswerYet = (steps, { lang = 'en', no = NOT_THERE[lang][0], asks = [], stt = { ok: true }, before = [], ...more } = {}) => {
  const failed = [[{ heard: 'why is the sky blue', turn: 't1', lang }], [{ error: no, noAi: true }]], has = { ...JSON.parse(HAS).say, stt };
  return runPage({ ...quick, readMs: 300, health: [{ say: { ...NO_AI, stt } }], asks: [...before, failed, ...asks], no, there: THERE[lang], has, none: { ...NO_AI, stt }, ...more, steps: `async (page) => {
    const { no, there, has, none } = page.opts, lens = () => document.getElementById('lens').textContent, health = (say) => { page.opts.health = [{ say }]; };
    const is = (what, want) => { if (lens() !== want) throw new Error(what + ': ' + JSON.stringify(lens())); }, bottom = () => page.screen().bottom;
    const ask = async () => { const n = page.asked().length; page.tap(); await page.until('listening', () => /^(?:Listening|正在[听聽])/.test(lens())); page.audio([1, 2, 3]); page.tap(); await page.until('sent', () => page.asked().length > n); };
    const reports = () => page.reports().map((r) => r.asked), chosen = async () => { health(has); await page.until('the AI is ready', () => lens() === there); };
    page.reports = () => globalThis.seenReports ?? [];
    const real = globalThis.fetch; globalThis.fetch = (route, init) => { if (String(route) === 'do/seen') (globalThis.seenReports ??= []).push(JSON.parse(init.body)); return real(route, init); };
    await page.until('started', () => lens().length > 20); ${before.length ? "await ask(); await page.until('the first one', () => page.opts.first ? new RegExp(page.opts.first).test(lens()) : true); if (/tea/i.test(lens())) { page.doubleTap(); await page.until('home', () => /up at/.test(lens())); }" : ''}
    await ask(); await page.until('the message', () => lens() === no); await (${steps})({ page, lens, health, is, bottom, ask, reports, chosen, no, there, has, none }); }` });
};

test('glasses: once an AI is there, "none is chosen yet" gives way by itself to "The AI is ready", in every form and language', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const no of NOT_THERE[lang]) for (const paints of [false, true]) {
    const stt = { ok: true, languages: [lang === 'en' ? 'en' : 'zh'], chinese: lang === 'zh-Hant' ? 'traditional' : 'simplified' };
    const r = await noAnswerYet(async ({ page, health, is, bottom, ask, lens, no, there, has }) => {
      await page.until('the touches: ' + bottom(), () => bottom() === page.opts.touches); await page.wait(500); is('it stays while there is none', no);
      const sent = page.asked().length; health(has); await page.until('the AI is ready', () => lens() === there); await page.wait(400); is('and stays', there);
      if (page.asked().length !== sent) throw new Error('nothing is sent again by itself'); if (document.getElementById('st').textContent !== 'Ready.') throw new Error(document.getElementById('st').textContent);
      page.swipeDown(); await page.wait(150); is('a swipe down', there); await ask(); await page.until('the answer', () => /Four\./.test(lens()));
    }, { lang, no, stt, paints, touches: TOUCHES[lang], phoneLang: { en: 'en-US', zh: 'zh-CN', 'zh-Hant': 'zh-TW' }[lang], asks: [[[{ heard: 'why', turn: 't2', lang }], [{ done: true, heard: 'why', reply: 'Four.', turn: 't2', lang }]]] });
    assert.equal(r.failed, null, `${lang} ${no}`);
  }
});

test('glasses: "none is chosen yet" can be read first, and what else is in the way or open is not hidden', async () => {
  await noAnswerYet(async ({ page, health, is, lens, no, there, has }) => { health(has); await page.wait(600); is('not gone at once', no); await page.until('ready', () => lens() === there); }, { readMs: 1500 });
  // a model that is still loading says so, and then that it is ready; no hearing, and Work IQ over an open line, are said
  await noAnswerYet(async ({ page, health, lens, has }) => { health({ ...has, llm: { ...has.llm, loading: true } }); await page.until('loading', () => /^The model is loading/.test(lens())); health(has); await page.until('ready', () => /^Local AI ready/.test(lens())); });
  await noAnswerYet(async ({ page, health, lens, has }) => { health({ ...has, ok: false, stt: { ok: false, error: 'Made up.' } }); await page.until('the hearing', () => lens() === 'Not ready: Made up.'); });
  await noAnswerYet(async ({ page, health, lens, has }) => { health({ ...has, workIq: { on: true, needsEncryption: true } }); await page.until('Work IQ', () => /^Work IQ is on, and this connection is not encrypted/.test(lens())); });
  // no connection, or an AI that was chosen and does not answer: the message stays
  await noAnswerYet(async ({ page, is, no }) => { page.opts.health = [{ down: true }]; await page.wait(700); is('no connection', no); page.opts.health = [{ notRunning: true }]; await page.wait(700); is('not running', no); });
  // the AI goes away again: "Tap to ask" does not stay
  await noAnswerYet(async ({ page, health, chosen, lens, none }) => { await chosen(); health(none); await page.until('the first screen', () => /^No AI yet\./.test(lens())); });
  await noAnswerYet(async ({ page, chosen, lens }) => { await chosen(); page.opts.health = [{ notRunning: true }]; await page.until('why', () => lens() === 'Not ready: LM Studio is not running.'); });
  // the microphone is on
  await noAnswerYet(async ({ page, health, lens, has }) => { page.tap(); await page.until('listening', () => /^Listening/.test(lens())); health(has); await page.wait(700); if (!/^Listening/.test(lens())) throw new Error(lens()); });
});

test('glasses: a timer that rings over "none is chosen yet" is not covered, and the last answer is still there afterwards', async () => {
  const tea = [[{ done: true, heard: 'tea', reply: 'Tea.', tool: { kind: 'timer', do: 'start', seconds: 4, label: 'tea', lang: 'en' } }]], four = [[{ heard: 'why', turn: 't0', lang: 'en' }], [{ done: true, heard: 'why', reply: 'Four.', turn: 't0', lang: 'en' }]];
  await noAnswerYet(async ({ page, health, lens, no, there, has }) => {
    await page.wait(2000); await page.until('it rings', () => lens() !== no && /tea/i.test(lens())); await page.wait(200); health(has); await page.wait(700); if (!/tea/i.test(lens())) throw new Error(lens());
    page.tap(); await page.until('the AI is ready', () => lens() === there);
  }, { before: [tea], first: '[Tt]ea' });
  await noAnswerYet(async ({ page, bottom, chosen, lens, health, no, none }) => {
    if (!/Up: last answer/.test(bottom())) throw new Error(bottom()); await chosen(); await page.until('the line', () => /Up: last answer/.test(bottom()));
    page.swipeUp(); await page.until('the answer', () => /Four\./.test(lens())); await page.wait(400); if (!/Four\./.test(lens())) throw new Error(lens());
    // "Shorter" from the menu, with the AI gone again: the same
    health(none); page.menu(1); await page.until('the message', () => lens() === no); if (!/Up: back to the answer/.test(bottom())) throw new Error(bottom()); await chosen();
  }, { before: [four], first: 'Four', asks: [[[{ error: NOT_THERE.en[0], noAi: true }]]] });
});

test('Home is not told of a failure when only an AI was missing, and is told when a question really failed', async () => {
  await noAnswerYet(async ({ page, reports, chosen }) => { await chosen(); await page.wait(200); if (reports().some(Boolean)) throw new Error(JSON.stringify(reports())); });
  // one that really failed is told; the one after it, which only wanted an AI, is the last question
  await noAnswerYet(async ({ page, reports }) => { await page.wait(250); if (!reports().includes('failed')) throw new Error('not told'); if (reports().at(-1) !== '') throw new Error(JSON.stringify(reports())); },
    { before: [[[{ heard: 'why', turn: 't0', lang: 'en' }], [{ error: 'Made up.' }]]], first: 'Made up' });
});

test('Home is not told of a failure when LM Studio was still starting or the hearing was still being fetched, and the glasses say what they said', async () => {
  const told = async (last) => {
    const r = await runPage({ ...quick, startingUntilAsked: true, asks: [[[last]]], steps: async (page) => {
      await page.until('not ready', () => page.drawn().length === 1); page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2, 3]); page.tap();
      await page.until('the message', () => page.drawn().some((t) => t.endsWith('Tap to try again.'))); await page.wait(150);
    } });
    assert.equal(r.failed, null); assert.ok(drawn(r).includes(`${last.error}\nTap to try again.`), JSON.stringify(drawn(r)));
    return r.fetches.filter((f) => f.route === 'do/seen').map((f) => JSON.parse(f.body).asked).at(-1);
  };
  for (const error of ['LM Studio is starting its server on the computer. This can take a minute. Ask again in a moment.', 'Getting the speech model ready (a one-time download of about 243 MB, 40% done). Typed questions already work.']) assert.equal(await told({ error, soon: true }), '', error);
  assert.equal(await told({ error: 'Made up.' }), 'failed', 'one that really failed');
  // a sentence of Help that is finished by voice is heard by itself first
  const HELP = { kind: 'touch', do: 'help', lang: 'en', groups: [{ id: 'apps', icon: 'spark', title: 'Your apps', about: 'a', items: [{ say: 'Make me an app that ...', start: 'Make me an app that ...', like: 'counts my push-ups', about: 'c' }] }] };
  const help = async (last) => { const r = await runPage({ beatMs: 60000, recheckMs: 60000, tool: HELP, do: { 'touch-hear': last }, steps: async (page) => {
    await page.until('ready', () => /ready/.test(page.last())); await window.askText('help'); await page.until('help', () => page.last().includes('> Your apps')); await page.wait(50); page.tap();
    await page.until('the line', () => page.last().includes('> Make me an app')); await page.wait(50); page.tap(); await page.until('listening', () => /^Listening/.test(page.last())); page.audio([1, 2, 3]); page.tap(); await page.until('it was heard', () => page.sent('touch-hear')); await page.wait(200);
  } }); assert.equal(r.failed, null); return r.fetches.filter((f) => f.route === 'do/seen').map((f) => JSON.parse(f.body).asked).at(-1); };
  assert.equal(await help({ error: 'Made up.' }), 'failed'); assert.notEqual(await help({ error: 'Getting the speech model ready.', soon: true }), 'failed');
});

// ---- a wish for an app that a model has to build, with nobody there to build it ----
const FIT = (text) => wrap(text, LINE_WIDTH, 99).length <= LINES - 4;
test('with no AI chosen, a wish for an app is told at once that nothing is built, wherever it is made; it waits under Apps, once', async () => {
  const g = await together({ env: { LLM_URL: 'http://127.0.0.1:1/v1' } });
  const waiting = async () => (await g.call('pc/own-apps')).jobs.map((j) => [j.request, j.state, j.kind, j.unchosen]);
  try {
    for (const [text, is, wish] of [
      ['make me an app that reads bird songs', /^Nothing is built yet: that needs an AI, and none is chosen\. Choose one on Home[^]*Your wish waits under Apps until CanUEven is closed\.$/, 'app that reads bird songs'],
      ['please make me an app that reads bird songs', /^Nothing is built yet/, 'app that reads bird songs'],
      ['给我做一个听鸟叫的应用', /^还没有制作：这需要 AI，还没有选好。[^]*“主页”[^]*你的要求留在“应用”页面/, '听鸟叫的应用'],
      ['create a ping pong game', /^Nothing is built yet: that needs an AI, and none is chosen\./, ''], ['create a ping pong game', /^Nothing is built yet/, ''], ['做一个乒乓球游戏', /^还没有制作：这需要 AI，还没有选好。/, ''],
    ]) {
      const r = await g.say(text);
      assert.match(r.reply, is, text); assert.ok(FIT(r.reply), text);
      assert.equal(r.tool.do, 'unbuilt'); assert.ok(r.screen.replace(/\s/g, '').startsWith(r.reply.replace(/\s/g, '')), r.screen);
      await g.pass(6); assert.equal(g.screen(), r.screen, 'and nothing else comes after it');
      if (wish) assert.deepEqual((await waiting()).filter(([w]) => w === wish), [[wish, 'failed', 'noModel', true]]);
    }
    const pages = (await g.call('apps')).apps;
    assert.deepEqual(pages.map((a) => [a.request, a.state, a.unchosen]).sort(), [['ping pong game', 'failed', true], ['乒乓球游戏', 'failed', true]].sort());
    // after the tap on "Build this as an app?", and after a yes
    assert.match((await g.say('make me something that logs whale songs')).screen, /^Build this as an app\?/);
    await g.pass(2); assert.match(await g.tap(), /^Nothing is built yet: that needs an AI/);
    // "try again" is that wish; what is said about something else is no new wish
    assert.match((await g.say('try again')).screen, /^Build this as an app\?[^]*whale songs/);
    assert.match((await g.say('yes')).reply, /^Nothing is built yet: that needs an AI/);
    assert.notEqual((await g.say("don't build an app")).tool?.do, 'offer');
    assert.equal((await waiting()).filter(([w]) => /whale/.test(w)).length, 1);
    // no words yet: asked first, and the answer is told the same
    assert.equal((await g.say('make me an app')).reply, 'What should the app do?');
    const told = await g.say('it names the birds it hears'); assert.match(told.reply, /^Nothing is built yet/);
    await g.pass(6); assert.match(g.screen(), /^Nothing is built yet/);
    // one of the ready designs needs no AI; a change to it that needs one is told so, and the app is as it was
    assert.equal((await g.say('make me an app that counts push-ups')).reply, '"Push-Ups" is ready.');
    const change = await g.say('make it play a song when I reach ten and show a dancing bear');
    assert.match(change.reply, /^Nothing is changed yet: that needs an AI, and none is chosen\./); assert.ok(FIT(change.reply));
    // the chat on the computer: there, with the button that chooses one, and no second line about it
    const chat = async (text) => { const r = await fetch(`${g.base}/k/${g.key}/chat/say`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: g.base }, body: JSON.stringify({ text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en', zone: 'UTC', at: { screen: 'home', trying: true } }) }); return (await r.text()).trim().split('\n').map((l) => JSON.parse(l)).findLast((l) => l.line).line; };
    for (const [text, is] of [['make me an app that reads frog songs', /^Nothing is built yet: that needs an AI, and none is chosen\. Choose one on Home\./], ['create a tennis game', /^Nothing is built yet: that needs an AI/], ['给我做一个听蛙叫的应用', /^还没有制作：这需要 AI/]]) {
      const line = await chat(text);
      assert.match(line.text, is, text); assert.equal(line.needsAi, true, text); assert.equal(line.choose.length, 1); assert.equal(line.work, undefined);
    }
    assert.match((await chat('make me an app')).text, /What should the app do\?/);
    assert.match((await chat('it names the frogs it hears')).text, /^Nothing is built yet/);
    const lines = (await g.call('chat')).lines ?? [];
    assert.ok(!lines.some((l) => /was not made/.test(l.text)), JSON.stringify(lines.at(-1)));
    assert.equal(g.builds(), 0);
    // "forget everything" takes every wish that waits, also one for this computer
    await g.call('holding/forget', {}, { Origin: g.base });
    assert.deepEqual([await waiting(), (await g.call('apps')).apps], [[], []]);
  } finally { await g.close(); }
});

test('nobody there to build it: a server that is off, a model that is still coming, one that takes its time, and a company', async () => {
  const off = Object.assign(new Error('x'), { code: 'unreachable' }), none = Object.assign(new Error('x'), { code: 'unreachable', none: { en: 'x' } });
  assert.equal(await nobodyFor({ cloud: true, model: () => Promise.reject(none) }), null, 'a company is not asked beforehand');
  assert.equal(await nobodyFor({ model: async () => ({ id: 'm' }) }), null);
  assert.equal(await nobodyFor({ model: () => new Promise(() => {}) }, 30), null);
  assert.equal(await nobodyFor({ model: () => Promise.reject(new Error('it is starting')) }), null);
  for (const code of ['unreachable', 'no model', 'token', 'model gone']) assert.equal((await nobodyFor({ model: () => Promise.reject(Object.assign(new Error('x'), { code })) })).code, code);
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const e of [off, none]) for (const change of [false, true]) assert.ok(FIT(notBuilt(e, lang, change)), notBuilt(e, lang, change));
  assert.match(notBuilt(off, 'en'), /the AI, and it is not ready\. Home in CanUEven on the computer says what to do\./);
  assert.match(notBuilt(none, 'zh-Hant', true), /^還沒有修改：這需要 AI，還沒有選好。/);
});

// ---- another AI builds the apps than the one that answers, and only that one is not ready ----
const APART_WHY = { none: /^LM Studio is chosen to build your apps, and it is not set up on this computer\./, unreachable: /^LM Studio builds your apps, and its server is not answering\./, 'no model': /^LM Studio builds your apps, and it has no chat model yet\./, 'model gone': /^LM Studio builds your apps, and it no longer has the model chosen for that\./, token: /^LM Studio builds your apps, and it does not accept CanUEven/ };
test('ChatGPT answers and LM Studio, which builds the apps, is not ready: a wish is sent to Apps with the real reason, not to Home, and not told that no AI is chosen', async () => {
  const g = await together({ env: { PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: 'http://127.0.0.1:1/v1', BUILD_PROVIDER: 'lmstudio', LLM_URL: 'http://127.0.0.1:1/v1' } });
  try {
    for (const [text, is] of [['make me an app that reads bird songs', /^Nothing is built yet: LM Studio builds your apps, and it is not (?:set up|answering)\. Open Apps in CanUEven on the computer: it says what to do\./], ['给我做一个听鸟叫的应用', /^还没有制作：你的应用由 LM Studio 制作，[^]*“应用”看怎么办/], ['create a ping pong game', /^Nothing is built yet: LM Studio builds your apps/]]) {
      const r = await g.say(text); assert.match(r.reply, is, text); assert.ok(FIT(r.reply), text); assert.doesNotMatch(r.reply, /Home|主页/);
      assert.deepEqual([r.tool.do, r.tool.none, r.tool.apart], ['unbuilt', false, 'lmstudio']);
    }
    const jobs = (await g.call('pc/own-apps')).jobs; assert.equal(jobs.length, 2);
    for (const j of jobs) { assert.deepEqual([j.state, j.kind, j.unchosen, j.apart], ['failed', 'noModel', false, 'lmstudio']); assert.ok([APART_WHY.none, APART_WHY.unreachable].some((why) => why.test(j.why)), j.why); assert.doesNotMatch(j.why, /Home/); }
    const [page] = (await g.call('apps')).apps; assert.equal(page.unchosen, undefined); assert.match(page.error, /^LM Studio (?:is chosen to build|builds) your apps/);
    // the chat on the computer: said from here, with the button that opens that place, and none for choosing on Home
    const r = await fetch(`${g.base}/k/${g.key}/chat/say`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: g.base }, body: JSON.stringify({ text: 'make me an app that reads frog songs', language: 'en', zone: 'UTC', at: { screen: 'home', trying: true } }) });
    const { line } = (await r.text()).trim().split('\n').map((l) => JSON.parse(l)).findLast((l) => l.line);
    assert.match(line.text, /^Nothing is built yet: LM Studio builds your apps, and it is not [^.]*\. Open Apps: it says what to do\./); assert.deepEqual([line.open, line.needsAi, line.choose], [{ place: 'apps.building' }, undefined, undefined]);
  } finally { await g.close(); }
});

test('which AI is not ready: only the one that builds, or also the one that answers; every reason in words, in each language', () => {
  const e = (code, more = {}) => Object.assign(new Error(`It is ${code}. Open Home.`), { code, ...more }), lm = { cloud: false }, gpt = { cloud: true };
  const own = { own: true, service: 'lmstudio', provider: lm, local: lm, questionsCloud: true };
  for (const x of [e('unreachable', { none: { en: 'x' } }), ...['unreachable', 'no model', 'model gone', 'token'].map((code) => e(code))]) {
    assert.equal(apartFrom(x, own), 'lmstudio'); assert.match(apartWhy(x, own), APART_WHY[x.none ? 'none' : x.code]); assert.ok(ZH[apartWhy(x, own)], apartWhy(x, own));
    for (const lang of ['en', 'zh', 'zh-Hant']) for (const change of [false, true]) { const said = notBuilt(x, lang, change, 'lmstudio'); assert.ok(FIT(said), said); assert.doesNotMatch(said, /undefined|Home|主页|主頁/); }
    assert.equal(apartFrom(x, { ...own, own: false }), '', 'one AI for both: Home says it'); assert.equal(apartFrom(x, { ...own, questionsCloud: false }), x.code === 'model gone' ? 'lmstudio' : '', 'LM Studio for both, another model: Home says it, but not that this model is gone');
  }
  assert.equal(apartFrom(e('unreachable'), { own: true, service: 'anthropic', provider: gpt, questionsCloud: false }), 'anthropic'); assert.equal(apartWhy(e('token'), { provider: gpt, local: lm }), 'It is token. Open Home.', 'a company says it itself');
  assert.equal(apartFrom(new Error('it broke'), own), ''); assert.equal(apartWhy(e('unreachable'), { provider: lm, local: null }), 'It is unreachable. Open Home.', 'a server on another computer keeps its address');
  const f = failure({ kind: 'noModel', apart: 'lmstudio', why: 'So.' }); assert.deepEqual([f.title, f.why, f.ways], ['The AI that builds your apps is not ready, so nothing was built.', 'So.', ['other', 'again']]); assert.ok(ZH[f.title]);
});
