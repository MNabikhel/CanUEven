// The first screen, the listening screen and the touches: the same everywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeTools } from '../glasses/index.js';
import { TOUCH, keys } from '../glasses/menu.js';
import { homePicture, firstPicture, shortPicture, listenShapes, voiceWords } from '../glasses/voice.js';
import { LINE_WIDTH, widthOf, pixelsOf } from '../glasses/text.js';
import { finished } from '../glasses/touch.js';
import { helpGroups } from '../features/touch.mjs';
import { FEATURES } from '../features/index.mjs';
import { LIST, TALK, drawn, mic, runPage } from './page.mjs';

const at = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), LANGS = ['en', 'zh', 'zh-Hant'];
const TIMER = { kind: 'timer', do: 'start', seconds: 300, label: 'tea', lang: 'en' }, FOCUS = { kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' };
const STEPS = { kind: 'steps', do: 'start', title: 'Make pancakes', need: [], steps: [{ text: 'Mix.', seconds: 0 }, { text: 'Turn it over.', seconds: 0 }], lang: 'en' };
const STAGE = { kind: 'stage', do: 'open', lang: 'en', talk: { id: 'aaaaaaaaaaaa', title: 'Update', kind: 'points', minutes: 0, text: 'Welcome everyone\nNext steps' } };
const PRACTICE = { kind: 'practice', about: 'Asking for a raise', who: 'Your boss', role: 'the boss', opener: 'You wanted to see me?', turns: 5, cloud: '', mark: '', lang: 'en' };
const DECIDE = { kind: 'decide', topic: 'The job', options: [], lang: 'en' };
/** A tool that only has a line, as an app that runs on has. */
const line = (kind, more) => ({ kind, create: ({ open }) => ({ take: () => open(), screen: () => [`${kind} is open`], note: () => `${kind} line`, ...more }) });

/** The tools and the first screen they go back to, with its lines. */
function desk(more = {}) {
  const it = { text: '', opened: [] };
  it.tools = makeTools({ draw: (text, full, picture, scene, voice) => Object.assign(it, { text, voice: voice ?? null, picture: picture ?? null }), home: () => { it.text = [it.tools.note, 'Local AI ready.\nTap to talk.'].filter(Boolean).join('\n\n'); }, current: () => it.text, now: () => 1e9, hear: async () => true, deaf() {}, ...more });
  return it;
}
const lines = (it) => it.tools.notes.map((n) => n.text);

test('a swipe down opens the first line of the first screen, whatever it is; what cannot wait stands first', async () => {
  const put = {
    timer: (t) => { t.take(TIMER); t.close(); }, focus: (t) => { t.take(FOCUS); t.close(); }, steps: (t) => { t.take(STEPS); t.close(); }, list: (t) => { t.take(LIST); t.close(); },
    stage: (t) => { t.take(STAGE); t.down(); t.tap(); assert.equal(t.close(), true); while (!/> Leave it for now/.test(current())) t.down(); t.tap(); },
  };
  let it; const current = () => it.text, order = ['timer', 'focus', 'stage', 'steps', 'list'];
  for (const kind of order) {
    it = desk(); put[kind](it.tools); assert.equal(it.tools.open, '', kind);
    const [first, ...rest] = it.tools.notes; assert.equal(rest.length, 0, kind); assert.equal(first.opens, true, kind); assert.doesNotMatch(first.text, /Swipe|Down|Say|\?/, 'it says how it stands, not what to do');
    assert.equal(it.tools.down(), true); assert.equal(it.tools.open, kind);
  }
  // two at once, put there in either order; and never more than two lines
  for (const [i, a] of order.entries()) for (const b of order.slice(i + 1)) for (const both of [[a, b], [b, a]]) {
    it = desk(); for (const kind of both) put[kind](it.tools);
    assert.equal(lines(it).length, 2); it.tools.down(); assert.equal(it.tools.open, a, both.join());
  }
  it = desk(); for (const kind of order) put[kind](it.tools); assert.equal(lines(it).length, 2); it.tools.down(); assert.equal(it.tools.open, 'timer');
});

test('an app\'s line opens the app, before the list; a line that nothing opens stands last', async () => {
  const kinds = [line('list', { swipes: () => true }), line('builder'), line('app', { swipes: () => true }), line('photo', { dismiss: () => true })], it = desk({ kinds });
  it.tools.take({ kind: 'app' }); it.tools.close(); assert.deepEqual(lines(it), ['app line', 'photo line'], 'what a double tap is for is never left out');
  assert.deepEqual(it.tools.notes.map((n) => [n.opens, n.ends]), [[true, false], [false, true]]);
  assert.equal(it.tools.down(), true); assert.equal(it.tools.open, 'app');
  const none = desk({ kinds: [line('builder')] }); none.tools.take({ kind: 'builder' }); none.tools.close(); assert.equal(none.tools.down(), false, 'the page then opens the apps');
});

test('the painted first screen: the touches fit, the first line has the arrow, and an idea stands only where no line does', () => {
  const two = [{ text: 'Tea: up at 14:05', opens: true }, { text: 'Make pancakes: step 2', opens: true }];
  for (const lang of LANGS) {
    const empty = homePicture({ lang, time: '10:47 PM', notes: [], nth: 0, words: '' }), full = homePicture({ lang, time: '10:47 PM', notes: two, answer: true, words: '' });
    assert.equal(empty.bottom, keys(lang, 'talk', 'apps', 'leave')); assert.equal(full.bottom, keys(lang, 'talk', 'first', 'answer'));
    for (const s of [empty, full, firstPicture({ lang, words: '' }), ...['nothing', 'short', 'noAnswer'].map((which) => shortPicture({ lang, which, words: '' })), ...['again', 'ask'].map((does) => shortPicture({ lang, which: 'noConnection', by: [does, 'answer', 'close'], words: '' }))]) assert.ok(widthOf(s.bottom) <= LINE_WIDTH, s.bottom);
    assert.match(JSON.stringify(empty.shapes), /Say: |说：|說：/); assert.doesNotMatch(JSON.stringify(full.shapes), /Say: |说：|說：/);
    const [a, b] = two.map((n) => full.shapes.find((s) => s.text === n.text)); assert.ok((a.light ?? 15) > (b.light ?? 15), 'the first is the bright one');
    for (let nth = 0; nth < 30; nth++) assert.doesNotMatch(JSON.stringify(homePicture({ lang, time: '1', notes: [], nth, words: '' }).shapes), /Show my apps|显示应用|顯示應用/);
  }
});

test('the painted first screen: a long first line keeps its end, which says when', () => {
  const size = (text) => homePicture({ lang: 'en', time: '1', notes: [{ text, opens: true }], words: '' }).shapes.find((s) => s.text === text).size;
  // 514 dots are there; the letters of the glasses are measured at about 21 dots
  for (const text of ['Tea: up at 14:05', 'The very long roast in the...: up at 10:59 PM', '西红柿炖牛腩小火慢炖一个...：14:05 到时']) assert.ok((pixelsOf(text) * size(text)) / 21.5 <= 514, `${text} ${size(text)}`);
  assert.equal(size('Tea: up at 14:05'), 24);
});

test('glasses: the first screen in words changes with what runs, so that a swipe down does what it names', async () => {
  const r = await runPage({ tool: STEPS, whileStarting: true, steps: async (page) => {
    const now = Date.now; let later = 0; Date.now = () => now() + later;   // before the page has taken its clock
    await page.until('ready', () => page.drawn().length > 0); await askText('pancakes'); await page.until('the steps', () => /Make pancakes/.test(page.last())); await page.wait(50);
    page.doubleTap(); await page.until('their line', () => /^Make pancakes: step 1/.test(page.last())); await page.wait(50); if (page.screen().bottom !== 'Down: open') throw new Error(page.screen().bottom);
    later = 864e5;                         // a day later the line is not shown any more
    await page.until('the line is gone', () => /^Local AI ready/.test(page.last())); await page.wait(50); if (page.screen().bottom !== 'Down: apps') throw new Error(page.screen().bottom);
  } });
  assert.deepEqual(mic(r), []);
});

const chinesePhone = "Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'zh-CN', languages: ['zh-CN'] } });";
const HEALTH = { ok: true, llm: { ok: true, model: 'x', cloud: false }, stt: { ok: true, languages: ['en', 'zh'] }, workIq: { on: false } };
test('glasses: another language on the phone page changes the first screen, and never makes one that is not ready say that it is', async () => {
  const steps = (first) => `async (page) => { await page.until('the first screen', () => page.drawn().length > 0 && ${first}.test(page.last())); await page.until('started', () => document.getElementById('st').textContent !== 'Starting...'); await page.wait(50);
    ${chinesePhone} dispatchEvent(new CustomEvent('page-language')); await page.wait(200); }`;
  const ready = await runPage({ healthAfterStarting: HEALTH, steps: steps('/Local AI ready/') }); assert.match(drawn(ready).at(-1), /^本地 AI 已就绪/);
  const not = await runPage({ healthAfterStarting: { ...HEALTH, workIq: { on: true, needsEncryption: true } }, steps: steps('/not encrypted/') });
  assert.ok(!drawn(not).some((t) => /已就绪|ready/.test(t)), drawn(not).join(' / '));
});

test('glasses: what went wrong is said in the language of the glasses, with what a tap does said once', async () => {
  for (const [ask, want] of [['drop', '和电脑的连接断开了。\n轻点再试一次。'], ['refuse', '没有连接。\n轻点再试一次。']]) assert.equal(drawn(await runPage({ healthAfterStarting: HEALTH, ask, phoneLang: 'zh-CN', steps: `async (page) => { ${chinesePhone} await page.until('ready', () => page.drawn().length > 0 && /AI/.test(page.last())); dispatchEvent(new CustomEvent('page-language'));
    await page.until('in Chinese', () => /已就绪/.test(page.last())); page.tap(); await page.until('listening', () => /正在听/.test(page.last())); page.audio([1, 2]); page.tap(); await page.until('the message', () => /再试一次/.test(page.last())); }` })).at(-1), want);
});

// ---- one listening screen ----
test('the interpreter, a practice, a decision and a question show the same sign and word while the microphone is on', async () => {
  const pen = { font: '', measureText: (t) => ({ width: (pixelsOf(t) * parseFloat(pen.font.match(/([\d.]+)px/)?.[1] ?? 17)) / 17 }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    for (const lang of LANGS) for (const tool of [TALK, PRACTICE, DECIDE]) {
      const it = desk(), w = voiceWords(lang);
      it.tools.take({ ...tool, lang }); assert.equal(it.voice, null, 'nothing says that it listens before a tap');
      it.tools.tap(); assert.ok(it.voice.bottom.startsWith(`${w.starting}   `), 'the microphone can be on from here: a word says so'); await new Promise((r) => { setTimeout(r, 0); }); it.tools.tick();
      assert.deepEqual(it.voice?.shapes, listenShapes(w.listening), `${tool.kind} ${lang}`); assert.equal(it.voice.hear, w.hear);
      assert.equal(it.voice.bottom, keys(lang, tool === TALK ? 'translate' : 'send', tool === TALK ? 'end' : 'cancel')); assert.ok(it.voice.main.split('\n').length <= 4);
      assert.match(it.text, /Listening|正在听|正在聽/, 'and so do the words');
    }
    // a double tap in the middle of an answer costs the answer, not the practice
    const it = desk(); it.tools.take(PRACTICE); it.tools.tap(); await new Promise((r) => { setTimeout(r, 0); }); it.tools.close(); assert.equal(it.tools.open, 'practice'); assert.equal(it.voice, null); it.tools.close(); assert.equal(it.tools.open, '');
  } finally { delete globalThis.document; }
});

const signs = (r) => r.calls.filter((c) => c.method === 'updateImageRawData').length;
/** The bottom lines, one after the other, from the first picture of the sign on. */
const under = (r) => r.calls.flatMap((c) => (c.method === 'textContainerUpgrade' ? (c.data.containerName === 'bottom' ? [c.data.content] : []) : c.method === 'rebuildPageContainer' ? c.data.textObject.filter((t) => t.containerName === 'bottom').map((t) => t.content) : []));
test('glasses: "Listening..." stands in words until the glasses have the sign; a sign they do not take leaves the words, and a screen they do not take switches the microphone off', async () => {
  const steps = async (page) => {
    await page.until('ready', () => page.calls('rebuildPageContainer').length > 0 || page.drawn().length > 0); page.tap();
    await page.until('the microphone', () => page.calls('audioControl').length === 1); await page.wait(500);
  };
  const r = await runPage({ paints: true, steps }), said = under(r), words = said.findIndex((t) => t.startsWith('Listening...   Tap: send')), plain = said.indexOf('Tap: send   Double tap: cancel');
  assert.ok(words >= 0 && plain > words, said.join(' / ')); assert.deepEqual(mic(r), [true]);
  // the word goes only after a picture, never before it
  const at = (is) => r.calls.findIndex(is), bottomIs = (t) => (c) => c.method === 'textContainerUpgrade' && c.data.containerName === 'bottom' && c.data.content === t;
  const on = at((c) => c.method === 'audioControl'), gone = at(bottomIs('Tap: send   Double tap: cancel')); assert.ok(r.calls.slice(on, gone).some((c) => c.method === 'updateImageRawData'));
  const refused = await runPage({ paints: true, noPictures: true, steps }); assert.ok(signs(refused) > 0); assert.match(drawn(refused).at(-1), /^Listening\.\.\./); assert.deepEqual(mic(refused), [true]);
  assert.ok(!under(refused).includes('Tap: send   Double tap: cancel'), 'the word stays');
  const lost = await runPage({ paints: true, steps: async (page) => {
    await page.until('ready', () => page.drawn().length > 0); await page.wait(100); page.draw = async () => false; page.tap();
    await page.until('switched off', () => page.calls('audioControl').length === 2);
  } });
  assert.deepEqual(mic(lost), [true, false]); assert.match(lost.elements.st.textContent, /did not show that the microphone was on/);
});

test('glasses: called off by the person ends on the first screen; taken off, it ends on the message', async () => {
  const run = (ends) => runPage({ steps: `async (page) => { await page.until('ready', () => page.drawn().length > 0); page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1]); ${ends}; await page.wait(250); }` });
  const own = await run('page.doubleTap()'); assert.equal(drawn(own).at(-1), 'Local AI ready.\nTap to talk.'); assert.ok(!drawn(own).some((t) => /Recording stopped/.test(t)));
  const off = await run('page.glassesAre({ isWearing: false })'); assert.equal(drawn(off).at(-1), 'Recording stopped.\nTap to talk.');
  for (const r of [own, off]) { assert.deepEqual(mic(r), [true, false]); assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0); }
});

test('the interpreter says what to know about a language in whole sentences', () => {
  globalThis.document = { createElement: () => ({ getContext: () => ({ font: '', measureText: () => ({ width: 1 }) }) }) };
  try {
    const it = desk(), note = 'The speech model on this computer may not know this language well. Speak slowly, in short sentences.';
    it.tools.take({ ...TALK, them: { ...TALK.them, note } }); assert.equal(it.picture.shapes.at(-1).text, note); assert.equal(it.picture.shapes.at(-1).lines, 3);
  } finally { delete globalThis.document; }
});

// ---- a sentence that Help begins ----
test('a sentence of Help and its spoken end become one, whatever part of the start was said again', () => {
  for (const [start, said, whole] of [
    ['Make me an app that ...', 'counts my push-ups', 'Make me an app that counts my push-ups'], ['Make me an app that ...', 'An app that counts my push-ups', 'Make me an app that counts my push-ups'],
    ['Make me an app that ...', 'Make an app which counts', 'Make an app which counts'], ['Make me an app that ...', 'make me an app that counts', 'make me an app that counts'],
    ['给我做一个……的应用', '一个数俯卧撑的应用', '给我做一个数俯卧撑的应用'], ['How do I say in Mandarin: ...', 'Where is it?', 'How do I say in Mandarin: Where is it?'],
  ]) assert.equal(finished(start, said), whole);
});
test('Help says all of how to connect a calendar: a tap shows it', () => {
  for (const lang of ['en', 'zh']) {
    const ctx = { cfg: { languages: [], provider: {}, llmUrl: 'http://127.0.0.1:1' }, zh: lang === 'zh', lang, talk: () => [], folder: path.join(at, 'no-such-folder') };
    const item = helpGroups(ctx, FEATURES).flatMap((g) => g.items).find((i) => (lang === 'zh' ? /“连接”/ : /Connectors/).test(JSON.stringify(i.lines ?? i.about))); assert.equal(item.lines.length, 2);
  }
});

const HELP = { kind: 'touch', do: 'help', lang: 'en', groups: [{ id: 'apps', icon: 'spark', title: 'Your apps', about: 'a', items: [{ say: 'Show my apps', about: 'b' }, { say: 'Make me an app that ...', start: 'Make me an app that ...', like: 'counts my push-ups', about: 'c' }] }] };
const atLine = `await page.until('ready', () => page.drawn().length > 0); await askText('help'); await page.until('help', () => page.drawn().at(-1).includes('> Your apps')); await page.wait(50); page.tap(); await page.until('the group', () => page.drawn().at(-1).includes('> Show my apps')); page.swipeDown(); await page.until('the line', () => page.drawn().at(-1).includes('> Make me an app')); page.opts.tool = null;`;
test('glasses: a sentence of Help that ends in "...": a tap records its end, which is sent with the start in front; a double tap goes back to that line', async () => {
  const r = await runPage({ tool: HELP, do: { 'touch-hear': { heard: 'Counts my push-ups.' } }, steps: `async (page) => { ${atLine}
    if (!/Tap: say it {3}Swipe: move {3}Double tap: back$/.test(page.drawn().at(-1))) throw new Error(page.drawn().at(-1));
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); if (!/Make me an app that \\.\\.\\.\\nlike: counts my push-ups/.test(page.drawn().at(-1))) throw new Error(page.drawn().at(-1));
    page.audio([1, 2]); page.doubleTap(); await page.until('back in help', () => page.drawn().at(-1).includes('> Make me an app')); await page.wait(50);
    page.tap(); await page.until('listening again', () => page.drawn().at(-1).startsWith('Listening')); page.audio([3, 4]); page.tap();
    await page.until('the answer', () => page.drawn().at(-1).includes('Four.')); await page.until('free', () => document.getElementById('st').textContent === 'Answered.'); await page.wait(450);
    page.tap(); await page.until('an ordinary question', () => page.drawn().at(-1).startsWith('Listening')); if (/push-ups|Make me/.test(page.drawn().at(-1))) throw new Error(page.drawn().at(-1)); }` });
  const sent = r.fetches.filter((f) => f.route.startsWith('ask-text')); assert.equal(JSON.parse(sent.at(-1).body).text, 'Make me an app that counts my push-ups.');
  assert.deepEqual(r.fetches.filter((f) => f.route === 'do/touch-hear').map((f) => f.body), [[3, 4]], 'what was called off is not sent'); assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

test('glasses: nothing heard for that end: the start is still there at the next try; without a microphone it waits in the box', async () => {
  const r = await runPage({ tool: HELP, do: { 'touch-hear': { heard: '' } }, steps: `async (page) => { ${atLine}
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2]); page.tap(); await page.until('silence', () => page.drawn().at(-1).startsWith('I heard nothing')); await page.until('free', () => !document.getElementById('s').disabled); await page.wait(50);
    page.opts.do['touch-hear'].heard = 'tells jokes'; page.tap(); await page.until('listening again', () => /^Listening[^]*Make me an app that/.test(page.drawn().at(-1))); page.audio([3]); page.tap(); await page.until('the answer', () => page.drawn().at(-1).includes('Four.')); }` });
  assert.equal(JSON.parse(r.fetches.filter((f) => f.route.startsWith('ask-text')).at(-1).body).text, 'Make me an app that tells jokes');
  const box = await runPage({ evenApp: false, tool: HELP, steps: async (page) => {
    const $ = (id) => document.getElementById(id); await page.until('ready', () => $('st').textContent === 'Ready.'); await askText('help'); $('t-tap').onclick(); $('t-down').onclick(); $('t-tap').onclick();
    if ($('q').value !== 'Make me an app that ') throw new Error($('q').value);
  } });
  assert.deepEqual(mic(box), []);
});

// ---- one set of touches ----
// What a touch does only in one tool. Everything else is said with the words in glasses/menu.js.
const OWN = {
  did: 'Tap: go on | Up: take back | Down: read on | Up: back | 轻点：继续 | 上滑：撤回 | 下滑：继续看 | 上滑：返回 | 輕點：繼續 | 上滑：撤回 | 下滑：繼續看',
  app: "Tap: delete | Double tap: don't | Tap: put away | Tap: OK | 轻点：删除 | 点两下：不删 | 轻点：收起 | 点两下：不收 | 轻点：知道了 | 輕點：刪除 | 點兩下：不刪 | 輕點：收起 | 點兩下：不收 | 輕點：知道了",
  breathe: 'Tap: pause | Tap: go on | Tap: close | Down: once more | 轻点：暂停 | 轻点：继续 | 轻点：关闭 | 下滑：再来一次 | 輕點：暫停 | 輕點：繼續 | 輕點：關閉 | 下滑：再來一次',
  builder: 'Down: try the idea | Down: try it | Down: the rest | 下滑：试试建议 | 下滑：试试 | 下滑：看下面 | 下滑：試試建議 | 下滑：試試 | 下滑：看下面 | Down: make that change | 下滑：做这个修改 | 下滑：做這個修改 | Tap: build it | Double tap: just answer | 轻点：开始制作 | 点两下：直接回答 | 輕點：開始製作 | 點兩下：直接回答 | Double tap: hide | Double tap: later | Tap: answer | Double tap: you decide | Double tap: never mind | Tap: say it again | Tap: say it more simply | 轻点：说简单一点 | 輕點：說簡單一點 | 点两下：隐藏 | 点两下：以后 | 轻点：回答 | 点两下：你来决定 | 点两下：算了 | 轻点：再说一次 | 點兩下：隱藏 | 點兩下：以後 | 輕點：回答 | 點兩下：你來決定 | 點兩下：算了 | 輕點：再說一次 | 点两下：稍后 | 点两下：让它决定 | 點兩下：稍後 | 點兩下：讓它決定 | Tap: stop | Tap: yes | Swipe: go on | 轻点：停止 | 轻点：是 | 滑动：继续 | 輕點：停止 | 輕點：是 | 滑動：繼續 | Tap: the rest | 轻点：看下面 | 輕點：看下面',
  captions: 'Double tap: microphone off | 点两下：关麦克风 | 點兩下：關麥克風 | Down: OK | 下滑：知道了 | Tap: start | Tap: what did I miss? | Down: back to now | Tap: what was I asked? | Down: back | Tap: start again | 轻点：开始 | 轻点：我错过了什么？ | 下滑：回到现在 | 轻点：问了我什么？ | 下滑：返回 | 轻点：重新开始 | 輕點：開始 | 輕點：我錯過了什麼？ | 下滑：回到現在 | 輕點：問了我什麼？ | 輕點：重新開始 | Up: all words | Up: more | Down: the question | 上滑：所有原话 | 上滑：更多 | 下滑：看问题 | 上滑：所有原話 | 下滑：看問題 | Tap: last 30 seconds | 轻点：看最近 30 秒 | 輕點：看最近 30 秒',
  card: 'Up: back to the answer | 上滑：回到回答',
  cards: 'Tap: turn over | Up: I knew it | Down: not yet | 轻点：翻面 | 上滑：我知道 | 下滑：还不会 | 輕點：翻面 | 上滑：我知道 | 下滑：還不會',
  counter: 'Tap: add one | Down: take one off | 轻点：加一 | 下滑：减一 | 輕點：加一 | 下滑：減一',
  connect: "Tap: do it | Tap: add it | Tap: yes | Double tap: don't | Down: read on | 轻点：添加 | 轻点：是 | 輕點：新增 | 輕點：是 | 轻点：执行 | 点两下：不要 | 下滑：继续看 | 輕點：執行 | 點兩下：不要 | 下滑：繼續看",
  stopwatch: 'Tap: lap | Swipe: stop | Tap: go on | Down: reset | Tap: start | 轻点：记圈 | 滑动：停止 | 轻点：继续 | 下滑：清零 | 轻点：开始 | 輕點：記圈 | 滑動：停止 | 輕點：繼續 | 下滑：清零 | 輕點：開始',
  counter: 'Tap: add one | Down: take one off | 轻点：加一 | 下滑：减一 | 輕點：加一 | 下滑：減一',
  decide: 'Down: skip | Up: back | Tap: see your reasons | Up: say it again | Tap: matters most | Down: next | Down: sum up | 下滑：跳过 | 上滑：返回 | 轻点：看你的理由 | 上滑：重说 | 轻点：最重要 | 下滑：下一条 | 下滑：小结 | 下滑：跳過 | 輕點：看你的理由 | 上滑：重說 | 輕點：最重要 | 下滑：下一條 | 下滑：小結',
  focus: 'Tap: pause | Tap: go on | Double tap: close, it runs on | Double tap: end the session | Tap: put this away | Tap: start round {n} | 轻点：暂停 | 轻点：继续 | 点两下：关闭，继续计时 | 轻点：收起 | 轻点：开始第 {n} 轮 | 輕點：暫停 | 輕點：繼續 | 點兩下：關閉，繼續計時 | 輕點：收起 | 輕點：開始第 {n} 輪',
  interpreter: "Up: I spoke | Up: they spoke | Tap: yes, go on | Double tap: don't | Tap: hear an answer | 上滑：是我说的 | 上滑：是对方说的 | 轻点：同意 | 点两下：不同意 | 轻点：听对方回答 | Up: send again | 上滑：再发一次 | 上滑：再傳一次 | 上滑：是我說的 | 上滑：是對方說的 | 輕點：同意 | 點兩下：不同意 | 輕點：聽對方回答",
  kept: "Tap: ask {c} | 轻点：问 {c} | 輕點：問 {c} | Tap: keep it here | Swipe: ask {c} | 轻点：记在这里 | 滑动：问 {c} | 輕點：記在這裡 | 滑動：問 {c} | Tap: keep | Double tap: don't | Tap: forget | Tap: read on | 轻点：看下一页 | 輕點：看下一頁 | Down: undo | Tap: keep all {n} pages | 轻点：记下 | 点两下：不记 | 轻点：忘掉 | 点两下：不忘 | 下滑：撤回 | 轻点：记下全部 {n} 页 | 輕點：記下 | 點兩下：不記 | 輕點：忘掉 | 點兩下：不忘 | 輕點：記下全部 {n} 頁",
  list: 'Tap: tick | 轻点：打勾 | 輕點：打勾 | Tap: yes | Swipe: no | 轻点：是 | 滑动：否 | 輕點：是 | 滑動：否',
  photo: 'Double tap: forget it | 点两下：忘掉它 | 點兩下：忘掉它',
  // connect-more: a question that waits for a connection
  plug: 'Tap: show it there | Double tap: not now | Tap: answer it | 轻点：在电脑上打开 | 点两下：以后再说 | 轻点：回答 | 輕點：在電腦上打開 | 點兩下：以後再說 | 輕點：回答',
  practice: 'Up: say it again | Down: finish | Tap: how did it go? | Tap: next | 上滑：重说 | 下滑：结束 | 轻点：看看表现如何 | 轻点：继续 | 上滑：重說 | 下滑：結束 | 輕點：看看表現如何 | 輕點：繼續',
  quiz: 'Tap: answer | Tap: next | 轻点：回答 | 轻点：下一题 | 輕點：回答 | 輕點：下一題',
  reminders: "Tap: set | Double tap: don't | Tap: remove | Tap: OK | 轻点：设置 | 点两下：不设 | 轻点：取消提醒 | 点两下：保留 | 轻点：知道了 | 輕點：設定 | 點兩下：不設 | 輕點：取消提醒 | 點兩下：保留 | 輕點：知道了",
  sight: "Tap: send | Double tap: don't | Swipe: more | 滑动：更多 | 滑動：更多 | 轻点：发送 | 点两下：不发 | 輕點：傳送 | 點兩下：不傳送",
  speak: 'Tap: send again | Up: say it again | 轻点：再发一次 | 上滑：重说 | 輕點：再傳一次 | 上滑：重說',
  stage: 'Double tap: pause | 点两下：暂停 | 點兩下：暫停 | Tap or swipe: move | 轻点或滑动：移动 | 輕點或滑動：移動 | Tap: start | Tap: tick | Swipe: more | Swipe: turn the page | 轻点：开始 | 轻点：打勾 | 滑动：更多 | 滑动：翻页 | 輕點：開始 | 輕點：打勾 | 滑動：更多 | 滑動：翻頁',
  desk: 'Up: say it again | Tap: put on computer | Double tap: drop | Down: take it off | 上滑：重说 | 轻点：放到电脑 | 点两下：丢弃 | 下滑：拿掉 | 上滑：重說 | 輕點：放到電腦 | 點兩下：丟棄',
  steps: 'Down: next | Down: finish | Down: {t} timer | Up: back | Down: start | Tap: yes | Down: no, next step | Tap: close | Tap: back to step {n} | Tap: back to the steps | Swipe: page {n} of {k} | 下滑：下一步 | 下滑：完成 | 下滑：{t}计时 | 上滑：上一步 | 下滑：开始 | 轻点：开始 | 下滑：不用，下一步 | 轻点：关闭 | 上滑：返回 | 轻点：回到第 {n} 步 | 轻点：回到步骤 | 滑动：第 {n}/{k} 页 | 下滑：{t}計時 | 下滑：開始 | 輕點：開始 | 輕點：關閉 | 輕點：回到第 {n} 步 | 輕點：回到步驟 | 滑動：第 {n}/{k} 頁 | Down: rest of it | 下滑：这一步还有 | 下滑：這一步還有',
  stopwatch: 'Tap: lap | Swipe: stop | Tap: go on | Down: reset | Tap: start | 轻点：记圈 | 滑动：停止 | 轻点：继续 | 下滑：清零 | 轻点：开始 | 輕點：記圈 | 滑動：停止 | 輕點：繼續 | 下滑：清零 | 輕點：開始',
  timer: 'Tap: pause | Tap: go on | Swipe: 1 min more or less | Up: +1 min | Double tap: remove | Down: all {n} | Down: pause | Down: go on | Tap: back to the steps | 轻点：暂停 | 轻点：继续 | 上下滑：加减1分钟 | 上滑：加1分钟 | 点两下：删除 | 下滑：全部{n}个 | 下滑：暂停 | 下滑：继续 | 轻点：回到步骤 | 輕點：暫停 | 輕點：繼續 | 上下滑：加減1分鐘 | 上滑：加1分鐘 | 點兩下：刪除 | 下滑：全部{n}個 | 下滑：暫停 | 下滑：繼續 | 輕點：回到步驟 | Double tap: close, it runs on | Double tap: close, all run on | Down: pause the timer | Down: all {n} timers | Double tap: back to the steps | 点两下：关闭，继续计时 | 下滑：全部 {n} 个 | 下滑：全部 {n} 个计时 | 点两下：回到步骤 | 點兩下：關閉，繼續計時 | 下滑：全部 {n} 個 | 下滑：全部 {n} 個計時 | 點兩下：回到步驟',
  zones: 'Down: later | Up: earlier | 下滑：晚一小时 | 上滑：早一小时 | 下滑：晚一小時 | 上滑：早一小時',
  write: 'Tap: stroke by stroke | Tap: next stroke | Tap: next character | Tap: back to the word | Up: one stroke back | Down: next character | 轻点：看笔顺 | 轻点：下一笔 | 轻点：下一个字 | 轻点：回到整个词 | 上滑：退回一笔 | 下滑：下一个字 | 輕點：看筆順 | 輕點：下一筆 | 輕點：下一個字 | 輕點：回到整個詞 | 上滑：退回一筆 | 下滑：下一個字',
};
const PART = /^(?:Tap|Swipe|Up|Down|Double tap|Let go|轻点|輕點|滑动|滑動|上滑|下滑|点两下|點兩下|松开|放開)(?:: |：)\S/u;
test('the touches have the words of menu.js on every screen, in three languages, but for the few that one tool alone needs', () => {
  const shared = new Set(LANGS.flatMap((l) => Object.values(TOUCH[l]))); let n = 0;
  for (const l of LANGS) assert.deepEqual(Object.keys(TOUCH[l]), Object.keys(TOUCH.en));
  for (const file of fs.readdirSync(path.join(at, 'glasses')).filter((f) => f.endsWith('.js') && f !== 'menu.js' && f !== 'phone.js')) {
    const own = new Set((OWN[file.slice(0, -3)] ?? '').split(' | '));
    for (const m of fs.readFileSync(path.join(at, 'glasses', file), 'utf8').matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
      for (const part of (m[1] ?? m[2] ?? m[3]).split(/ {3}/)) if (PART.test(part) && !/[.。]$/.test(part)) { n++; assert.ok(shared.has(part) || own.has(part), `glasses/${file}: "${part}" is in neither menu.js nor the list above`); }
    }
  }
  assert.ok(n > 100, `${n} touches`);
});

test('no old name in anything shown: one word for the touchpad and for the AI on this computer, and no inner part', () => {
  const files = (dir) => fs.readdirSync(path.join(at, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(`${dir}/${d.name}`) : /\.(?:m?js|html)$/.test(d.name) ? [`${dir}/${d.name}`] : []));
  for (const file of [...['glasses', 'features', 'panel', 'glassapps', 'connectors'].flatMap(files), 'app.html', 'panel.html', 'panel.js']) {
    const text = fs.readFileSync(path.join(at, file), 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '').replace(/\s\/\/ .*$/gm, '').replace(/<!--[^]*?-->/g, '');
    assert.doesNotMatch(text, /触摸板|觸摸板|本机 ?AI|本機 ?AI|[Bb]ridge key|[Tt]he bridge answered/u, file);
  }
});
