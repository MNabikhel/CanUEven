// With no AI (none chosen, or LM Studio closed) the glasses still hear: what needs no AI is done, and what needs one gets
// one plain line with what to do and two things that work now. Where none is chosen yet, the first screen is the ordinary one, with
// a word about the AI: not a fault message.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { runPage, mic, drawn } from './page.mjs';
import { firstPicture, homePicture } from '../glasses/voice.js';
import { makeFirst } from '../glasses/touch.js';
import { widthOf, LINE_WIDTH } from '../glasses/text.js';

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
