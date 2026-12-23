// Touches that were meant for something else, on the real page (page.mjs): Even's own menu, which opens
// with a tap and then a hold, a tap that comes a moment too late, and screens the glasses did not take.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeTools, makeFirst } from '../glasses/index.js';
import { LIST, TALK, drawn, html, mic, runPage } from './page.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

// ---- touches while a tool is open, and Even's menu, which opens with a tap and then a hold ----
const TIMER = (seconds) => ({ kind: 'timer', do: 'start', seconds, label: 'tea', lang: 'en' });
const CLOUD_TALK = { ...TALK, online: 'OpenAI' };
/** Opens the tool of the scenario; what follows is the scenario. */
const opened = (then) => `async (page) => {
  const last = page.last, sent = (what) => page.sent(what);
  const listens = () => page.calls('audioControl').at(-1)?.data.isOpen === true;
  await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
  await askText('open it'); await page.wait(50);
  await (${then})(page, { last, sent, listens });
}`;

test("glasses: Even's menu over the listening interpreter switches the microphone off, and nothing it heard is sent", async () => {
  for (const menu of ['hold', 'foregroundEnter']) {
    const steps = opened(`async (page, { last, sent, listens }) => {
      page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]);
      page.${menu}(); await page.until('the microphone off', () => !listens()); await page.wait(50);
      if (!/microphone went off/.test(last())) throw new Error('it says: ' + last());
      if (sent('interpret-hear')) throw new Error('it was sent');
    }`);
    assert.deepEqual(mic(await runPage({ tool: TALK, steps })), [true, false], menu);
  }
});

test('glasses taken off while the interpreter listens: it says that the microphone went off, stays open, and the next tap is a turn', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, listens }) => {
    page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]);
    page.glassesAre({ isWearing: false }); await page.until('the microphone off', () => !listens() && /microphone went off/.test(last()));
    if (!/taken off/.test(document.getElementById('st').textContent)) throw new Error('the phone says: ' + document.getElementById('st').textContent);
    page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening again', () => listens() && /Tap: translate/.test(last()));
  }) });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio') || f.route.includes('interpret-hear')).length, 0);
});

test('glasses: holding while the interpreter is open is a turn there, not a question; a short one is not sent', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, sent, listens }) => {
    page.hold(); await page.until('listening', () => /Listening[^]*Let go: send/.test(last())); page.audio([1, 2, 3]); page.letGo(); await page.wait(50);
    if (listens() || sent('interpret-hear') || !/Hold, speak, then let go/.test(last())) throw new Error('after a short hold: ' + last());
    page.hold(); await page.until('listening again', () => /Let go: send/.test(last())); page.audio([4, 5, 6]); await page.wait(450); page.letGo(); page.tap();
    await page.until('the turn', () => sent('interpret-hear') === 1); await page.wait(50);
    if (document.getElementById('tool-row').hidden) throw new Error('the interpreter was closed');
  }) });
  assert.deepEqual(r.fetches.filter((f) => f.route.includes('interpret-hear')).map((f) => f.body), [[4, 5, 6]]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0); assert.deepEqual(mic(r), [true, false, true, false]);
});

test("glasses: a hold is never the yes to a cloud service, and the phone's Talk button is a turn of the interpreter", async () => {
  const no = await runPage({ tool: CLOUD_TALK, steps: opened(async (page, { last }) => {
    page.hold(); await page.wait(100); page.letGo(); document.getElementById('b').onclick(); await page.wait(100);
    if (!/sent to\nOpenAI/.test(last())) throw new Error('it says: ' + last());
  }) });
  assert.deepEqual(mic(no), []);
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, sent }) => {
    document.getElementById('b').onclick(); await page.until('listening', () => /Tap: translate/.test(last())); page.audio([1]);
    document.getElementById('b').onclick(); await page.until('the turn', () => sent('interpret-hear') === 1);
  }) });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
  // a list has no use for them: they ask a question, as ever, and tick nothing
  await runPage({ tool: LIST, steps: opened(async (page, { last }) => { document.getElementById('b').onclick(); await page.until('listening', () => last() === 'Listening...\nTap to send.'); if (page.drawn().some((t) => /1\/3/.test(t))) throw new Error('ticked'); }) });
});

test("glasses: a hold straight after a tap takes back what the tap did: the timer runs on, a yes is asked again, a turn is not sent", async () => {
  await runPage({ tool: TIMER(300), steps: opened(async (page, { last }) => {
    page.tap(); await page.until('paused', () => /^Tea {2}\(paused\)/.test(last())); page.hold(); await page.until('running', () => /^Tea\n[^]*Tap: pause/.test(last())); page.letGo();
  }) });
  await runPage({ tool: CLOUD_TALK, steps: opened(async (page, { last }) => {
    page.tap(); await page.until('the yes', () => /Tap, then one of you/.test(last())); page.hold(); await page.until('asked again', () => /sent to\nOpenAI/.test(last()));
  }) });
  const steps = (menu) => opened(`async (page, { last, sent, listens }) => {
    page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]); page.tap(); await page.wait(300);
    if (listens() || sent('interpret-hear')) throw new Error('the microphone goes off at once, and the words wait a moment');
    if (${menu}) { page.hold(); await page.wait(1700); if (sent('interpret-hear') || !/microphone went off/.test(last())) throw new Error('it says: ' + last()); }
    else await page.until('the turn', () => sent('interpret-hear') === 1);
  }`);
  await runPage({ tool: TALK, steps: steps(true) }); await runPage({ tool: TALK, steps: steps(false) });
});

test("tools: what else a tap did is taken back for Even's menu: a tick, a quiz answer, a stopped alarm, a kept note", async () => {
  const drawn = [], posts = []; let t = 1e6, menu;
  const tools = makeTools({ draw: (s) => drawn.push(s), now: () => t, sure: () => new Promise((r) => { menu = () => { r(false); tools.untap(); }; }),
    post: async (name) => { posts.push(name); return { ok: true }; } });
  const settle = () => new Promise((r) => { setTimeout(r, 0); });
  tools.take(LIST); tools.tap(); assert.match(drawn.at(-1), /1\/3/); tools.untap(); assert.match(drawn.at(-1), /0\/3[^]*> \[ {2}\] milk/);
  tools.tap(); tools.down(); tools.untap(); assert.match(drawn.at(-1), /1\/3/, 'only straight after the tap');
  tools.take({ kind: 'quiz', lang: 'en', title: 'Q', questions: [{ ask: 'One?', choices: ['a', 'b'], right: 0 }] }); tools.tap(); assert.match(drawn.at(-1), /Right!/); tools.untap(); assert.match(drawn.at(-1), /> A\. a/);
  tools.take(TIMER(5)); t += 6000; tools.tick(); assert.match(drawn.at(-1), /Time's up/); tools.tap(); tools.untap(); tools.tick(); assert.equal(tools.open, 'timer'); t += 700; assert.match(drawn.at(-1), /Time's up/);
  tools.tap();
  const note = (what) => ({ kind: 'kept', do: what, id: 'n1', text: 'the car is on level 3', items: [{ id: 'n1', text: 'the car is on level 3', at: t }], lang: 'en' });
  tools.take(note('forget')); t += 1000; tools.tap(); await settle(); assert.deepEqual(posts, [], 'a note is deleted only when no hold has followed');
  menu(); await settle(); assert.deepEqual(posts, []); assert.match(drawn.at(-1), /Forget this\?/);
  tools.take(note('keep')); t += 1000; tools.tap(); await settle(); assert.deepEqual(posts, ['kept-yes']); menu(); await settle(); assert.deepEqual(posts, ['kept-yes', 'kept-no']); assert.match(drawn.at(-1), /Not kept/);
});

test('glasses: a timer that rings while the app is away stays on the display, and what it covered does not say "Listening"', async () => {
  const r = await runPage({ tool: TIMER(2), steps: opened(async (page, { last }) => {
    page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); page.tap(); await page.until('listening', () => last().startsWith('Listening'));
    page.foregroundExit(); await page.until('the alarm', () => last().includes("Time's up")); page.foregroundEnter(); await page.wait(100);
    if (!last().includes("Time's up")) throw new Error('covered by: ' + last());
<<<<<<< ours
    await page.wait(700);
    page.tap(); await page.until('what was there before', () => last() === 'Recording stopped.\nTap to talk.');
||||||| base
    page.tap(); await page.until('what was there before', () => last() === 'Recording stopped.\nTap to talk.');
=======
    await page.wait(600); page.tap();   // a tap right as it came would be for the screen before await page.until('what was there before', () => last() === 'Recording stopped.\nTap to talk.');
>>>>>>> theirs
  }) });
  assert.equal(r.elements.st.textContent, 'Recording stopped. Tap to talk.');
});

test('glasses that are not worn: the interpreter does not listen at the first tap, the phone says why, and other tools are not in the way', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, listens }) => {
    page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); page.tap(); await page.wait(100);
    if (listens() || !/^The glasses are not being worn/.test(last())) throw new Error('it says: ' + last());
    page.tap(); await page.until('listening', () => listens() && /Listening/.test(last()));
  }) });
  assert.deepEqual(mic(r), [true]);
  // the large letters cover the phone's status line
  const seen = await runPage({ tool: TALK, steps: async (page) => {
    const made = [], make = document.createElement; document.createElement = () => { const e = make(); made.push(e); return e; };
    await page.until('ready', () => page.drawn().length > 0); await askText('open it'); await page.wait(50);
    page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); made.find((e) => e.id === 'sheet-talk').onclick(); await page.wait(50);
    document.getElementById('found').textContent = made.filter((e) => !e.hidden && /not being worn/.test(e.textContent)).map((e) => e.id).join();
  } });
  assert.equal(seen.elements.found.textContent, 'sheet-note'); assert.deepEqual(mic(seen), []);
  await runPage({ tool: LIST, steps: opened(async (page, { last }) => { page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); page.tap(); await page.until('a tick', () => /1\/3/.test(last())); }) });
});

test('glasses: a screen of a tool that is still on its way does not cover "Listening...", nor what comes after it', async () => {
  const HELP = { kind: 'touch', do: 'hold', lang: 'en', lines: Array.from({ length: 30 }, (_, i) => 'Line number ' + i + ' of what is held.') };
  const swiped = (then) => opened(`async (page, { last, sent }) => {
    await page.until('the pages', () => last().includes('1/')); page.swipeDown(); page.swipeDown(); page.swipeDown(); ${then}
  }`);
  const r = await runPage({ tool: HELP, drawDelayMs: 150, steps: swiped("page.tap(); await page.wait(700);") });
  assert.equal(drawn(r).at(-1), 'Listening...\nTap to send.'); assert.deepEqual(r.overtook, [], 'it waits for the older screen');
  const off = await runPage({ tool: HELP, drawDelayMs: 150, steps: swiped("page.tap(); await page.wait(60); page.doubleTap(); await page.wait(700);") });
  assert.equal(drawn(off).at(-1), 'Local AI ready.\nTap to talk.');
  const typedOne = await runPage({ tool: HELP, drawDelayMs: 150, steps: swiped("page.opts.tool = null; askText('why'); await page.wait(900);") });
  assert.match(drawn(typedOne).at(-1), /Four\./); assert.ok(!drawn(typedOne).slice(drawn(typedOne).lastIndexOf('Thinking...')).some((s) => /Line number/.test(s)));
  assert.deepEqual(typedOne.overtook, []); assert.ok(!drawn(typedOne).some((s) => /4\/\d/.test(s)), 'a page nobody waits for any more is not drawn');
});

test('phone: an example ends the interpreter and is asked; the box says that typing translates, and only while it does', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page) => {
    const $ = (id) => document.getElementById(id), box = () => $('q').placeholder + ' | ' + $('s').textContent;
    if (box() !== 'Say something in Spanish | Translate') throw new Error('the box says: ' + box());
    page.opts.tool = null; await window.tryIt('Set a timer for five minutes');
    if (box() !== 'Type a question | Ask' || !$('tool-row').hidden) throw new Error('afterwards: ' + box());
  }) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-text')).map((f) => JSON.parse(f.body).text), ['open it', 'Set a timer for five minutes']);
  assert.equal(r.fetches.filter((f) => f.route.includes('interpret-say')).length, 0);
  assert.match(fs.readFileSync(path.join(here, '..', 'glasses', 'look.js'), 'utf8'), /window\.tryIt\(text\)/);
});

test('a picture chosen while the interpreter is open takes its large letters away; forgetting the picture brings both back', async () => {
  const drawn = []; let sheet, mic = false, t = 1e6;
  const tools = makeTools({ now: () => t, draw: (s) => drawn.push(s), sheet: (what) => { sheet = what; }, shrink: async () => 'data:,', hear: async () => { mic = true; return true; }, deaf: () => { mic = false; },
    get: async (name) => (name.startsWith('photo-read') ? { lines: ['A menu'] } : {}), post: async () => ({ id: 7 }) });
  const settle = () => new Promise((r) => { setTimeout(r, 5); });
  tools.take(TALK); assert.equal(sheet.text, 'Hola'); tools.tap(); await settle(); assert.ok(mic);
  tools.take({ kind: 'photo', do: 'send', file: {} }); await settle();
  assert.match(drawn.at(-1), /A menu/); assert.equal(sheet, null, 'no buttons that do nothing'); assert.equal(mic, false);
  tools.tick(); assert.equal(sheet, null); tools.close();
  assert.equal(tools.open, 'interpreter'); assert.match(drawn.at(-1), /Spanish and English/); assert.equal(sheet.text, 'Hola'); assert.equal(sheet.on, undefined);
  // also when a timer rang over the picture meanwhile
<<<<<<< ours
  tools.take(TIMER(5)); tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); t += 6000; tools.tick(); assert.equal(tools.open, 'timer'); t += 700;
  tools.tap(); assert.equal(tools.open, 'photo'); t += 700; tools.close(); assert.equal(tools.open, 'interpreter'); assert.equal(sheet.text, 'Hola');
  t += 700; tools.close(); assert.equal(tools.open, '', 'and nothing is left under it');
||||||| base
  tools.take(TIMER(5)); tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); t += 6000; tools.tick(); assert.equal(tools.open, 'timer');
  tools.tap(); assert.equal(tools.open, 'photo'); tools.close(); assert.equal(tools.open, 'interpreter'); assert.equal(sheet.text, 'Hola');
  tools.close(); assert.equal(tools.open, '', 'and nothing is left under it');
=======
  tools.take(TIMER(5)); tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); t += 6000; tools.tick(); assert.equal(tools.open, 'timer');
  t += 600; tools.tap(); assert.equal(tools.open, 'photo'); tools.close(); assert.equal(tools.open, 'interpreter'); assert.equal(sheet.text, 'Hola');
  tools.close(); assert.equal(tools.open, '', 'and nothing is left under it');
>>>>>>> theirs
  tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); tools.away(); assert.equal(sheet, null); assert.equal(tools.open, '');
});

test('a timer that rings only covers the interpreter for a moment: typing still goes there, and a hold does not end it', async () => {
  let t = 1e6, sheet; const posts = [], tools = makeTools({ draw() {}, now: () => t, sheet: (what) => { sheet = what; }, post: async (name, body) => { posts.push(body.text); return { text: 'Hola', parts: [] }; } });
  tools.take(TIMER(5)); tools.take(TALK); t += 6000; tools.tick(); assert.equal(tools.open, 'timer'); t += 700;
  assert.ok(sheet, 'its large letters stay'); assert.equal(tools.hold(), true); assert.equal(tools.typed('Hello'), true); assert.deepEqual(posts, ['Hello']);
  t += 600; tools.tap(); assert.equal(tools.open, 'interpreter');
});

test('the tip that a double tap closes an answer is not shown where a double tap does something else', async () => {
  const f = makeFirst({ load: async () => '{"asked":true,"tips":{"hold":-1,"help":-1}}' }), tip = 'Tip: double tap closes an answer.'; await f.start();
  assert.equal(f.answered('Because.', { picture: true }), ''); assert.equal(f.answered('Because.'), tip, 'leaving it out did not count as shown'); assert.equal(f.answered('Because.'), '');
  assert.match(html, /answered\(pages\[0\], \{[^}]*picture: pictured/);
});

test('the interpreter says that it listens in the words that the answers about the microphone name', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), hear: async () => true });
    tools.take({ ...TALK, lang }); tools.tap(); await new Promise((r) => { setTimeout(r, 0); });
    assert.match(drawn.at(-1), { en: /\nListening\.\.\.\n/, zh: /\n正在听……\n/, 'zh-Hant': /\n正在聽……\n/ }[lang], lang);
  }
});

/** Tools with a wait that the check ends itself: answer(false) is a hold of Even's menu. */
function waiting(more = {}) {
  const drawn = [], posts = [], seen = {}; let answer;
  const tools = makeTools({ draw: (s) => drawn.push(s), sheet: (what) => { seen.sheet = what; }, hear: async () => true, deaf() {}, now: () => seen.t, sure: () => new Promise((r) => { answer = r; }),
    post: async (name) => { posts.push(name); return { ok: true }; }, ...more });
  seen.t = 1e6;
  return { tools, posts, seen, last: () => drawn.at(-1), answer: async (ok) => { answer(ok); await new Promise((r) => { setTimeout(r, 5); }); }, settle: () => new Promise((r) => { setTimeout(r, 5); }) };
}
const NOTE = (what, more = {}) => ({ kind: 'kept', do: what, id: 'n1', text: 'the car is on level 3', items: [{ id: 'n1', text: 'the car is on level 3', at: 1e6 }], lang: 'en', ...more });

test("glasses: a swipe between the tap and the hold of Even's menu leaves nothing waiting: the next tap works", async () => {
  await runPage({ tool: TALK, steps: opened(async (page, { last, sent, listens }) => {
    page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]); page.tap(); await page.wait(200); page.swipeDown(); await page.wait(200); page.hold(); page.letGo();
    await page.until('taken back', () => /microphone went off/.test(last())); if (sent('interpret-hear')) throw new Error('it was sent');
    await page.wait(500); page.tap(); await page.until('listening again', () => listens() && /Listening/.test(last()));
  }) });
  await runPage({ tool: NOTE('forget'), steps: opened(async (page, { last, sent }) => {
    await page.wait(650); page.tap(); await page.until('busy', () => /One moment/.test(last())); page.swipeDown(); await page.wait(200); page.hold(); page.letGo();
    await page.until('asked again', () => /Tap: forget/.test(last())); if (sent('kept-forget')) throw new Error('it was sent');
  }) });
  // the same after a tap that stopped a timer ringing over the interpreter
  const { tools, posts, seen, last, answer, settle } = waiting();
  tools.take(TIMER(5)); tools.take(TALK); tools.tap(); await settle(); tools.tap(); assert.match(last(), /Writing it out/);
<<<<<<< ours
  seen.t += 6000; tools.tick(); seen.t += 700; tools.tap(); assert.equal(tools.open, 'interpreter'); tools.untap(); await answer(false); tools.tick(); assert.match(last(), /Time's up/);
  seen.t += 700; tools.tap(); assert.match(last(), /microphone went off/); assert.deepEqual(posts, []);
||||||| base
  seen.t += 6000; tools.tick(); tools.tap(); assert.equal(tools.open, 'interpreter'); tools.untap(); await answer(false); tools.tick(); assert.match(last(), /Time's up/);
  tools.tap(); assert.match(last(), /microphone went off/); assert.deepEqual(posts, []);
=======
  seen.t += 6000; tools.tick(); seen.t += 600; tools.tap(); assert.equal(tools.open, 'interpreter'); tools.untap(); await answer(false); tools.tick(); assert.match(last(), /Time's up/);
  seen.t += 600; tools.tap(); assert.match(last(), /microphone went off/); assert.deepEqual(posts, []);
>>>>>>> theirs
});

test("glasses: a timer that rings while the microphone is going off is not covered by 'Recording stopped'", async () => {
  const pages = [];
  for (const [away, says, back = 'Recording stopped.'] of [['page.hold()', 'Recording stopped'], ['page.foregroundExit(); page.foregroundEnter()', 'Recording stopped'], ['page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false })', 'taken off'],
    ['page.doubleTap()', '', 'Local AI ready.']]) {
    const steps = opened(`async (page, { last }) => {
      page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); await page.wait(1000); page.tap(); await page.until('listening', () => last().startsWith('Listening'));
      ${away}; await page.until('the alarm', () => last().includes("Time's up")); await page.wait(1800);
      if (!last().includes("Time's up")) throw new Error('covered by: ' + last());
      if (!document.getElementById('st').textContent.includes(${JSON.stringify(says)})) throw new Error('the phone says: ' + document.getElementById('st').textContent);
      page.tap(); await page.until('what was there before', () => last() === '${back}\\nTap to talk.');
    }`);
    pages.push(runPage({ tool: TIMER(2), offDelayMs: 2500, steps }));
  }
  // the hold itself begins the recording, and the menu or a short hold ends it
  for (const [ends, says] of [['page.foregroundEnter()', 'Recording stopped'], ['page.letGo()', 'too short']]) {
    pages.push(runPage({ tool: TIMER(2), offDelayMs: 2500, steps: opened(`async (page, { last }) => {
      page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); await page.wait(1000); page.hold(); await page.until('listening', () => last().startsWith('Listening'));
      ${ends}; await page.until('the alarm', () => last().includes("Time's up")); await page.wait(1800);
      if (!last().includes("Time's up")) throw new Error('covered by: ' + last());
      if (!document.getElementById('st').textContent.includes('${says}')) throw new Error('the phone says: ' + document.getElementById('st').textContent);
    }`) }));
  }
  await Promise.all(pages);
});

test("phone: the status line says that the interpreter listens, and no longer what stopped it before", async () => {
  await runPage({ tool: TALK, steps: opened(async (page, { last, listens }) => {
    const st = () => document.getElementById('st').textContent, on = () => page.until('listening', () => listens() && /Listening/.test(last()) && st() === 'Listening.');
    page.glassesAre({ isWearing: true }); page.tap(); await on();
    page.glassesAre({ isWearing: false }); await page.until('why it stopped', () => !listens() && /taken off/.test(st()));
    page.tap(); await page.until('not worn', () => /not being worn/.test(st())); page.tap(); await on();
    page.foregroundExit(); await page.until('nothing old', () => st() === 'Ready.');
  }) });
});

test("tools: a double tap while 'forget' or 'ask the AI' still waits calls it off", async () => {
  const { tools, posts, seen, last, answer } = waiting();
  tools.take(NOTE('forget')); seen.t += 1000; tools.tap(); assert.match(last(), /One moment/); tools.close(); assert.match(last(), /It stays kept/);
  await answer(true); assert.deepEqual(posts, []); assert.match(last(), /It stays kept/); assert.equal(tools.open, 'kept'); tools.close(); assert.equal(tools.open, '');
  tools.take(NOTE('show', { ask: 'where is the car' })); seen.t += 1000; tools.tap(); tools.close(); await answer(true); assert.deepEqual(posts, []);
  // once it has been sent, a double tap only closes
  tools.take(NOTE('forget')); seen.t += 1000; tools.tap(); await answer(true); assert.deepEqual(posts, ['kept-forget']); assert.match(last(), /Forgotten/);
  // and a timer that a tap paused and a double tap closed does not come back with a hold
  tools.take(TIMER(300)); tools.tap(); tools.close(); tools.untap(); assert.equal(tools.note, '');
});

test("tools: Even's menu after 'ask the AI', a page of help or a language takes that tap back too", async () => {
  const asked = [], { tools, posts, seen, last, answer, settle } = waiting({ ask: (text) => asked.push(text) });
  tools.take(NOTE('show', { ask: 'where is the car' })); const before = last(); seen.t += 1000; tools.tap(); await settle(); assert.match(last(), /One moment/); assert.deepEqual(posts, []);
  tools.untap(); await answer(false); assert.equal(last(), before); assert.deepEqual([...posts, ...asked], []);
  tools.tap(); await answer(true); assert.deepEqual([...posts, ...asked], ['kept-ask', 'where is the car']);
  tools.take({ kind: 'touch', do: 'help', lang: 'en', groups: [{ id: 'do', title: 'Learn', items: [{ say: 'Quiz me', about: 'a quiz', lines: ['Say quiz me about rivers.'] }, { say: 'Teach me', about: 'cards' }] }] }); const list = last(); assert.match(list, /> Learn/);
  tools.tap(); const group = last(); assert.match(group, /> Quiz me/); tools.untap(); assert.equal(last(), list, 'a group that was opened'); tools.tap();
  tools.tap(); assert.match(last(), /about rivers/); tools.untap(); assert.equal(last(), group);
  tools.take({ ...TALK, do: 'choose', languages: [TALK.them, { ...TALK.them, code: 'fr', name: 'French' }] }); tools.down(); const choice = last(); assert.match(choice, /> French/);
  tools.tap(); assert.match(last(), /French and English/); tools.untap(); assert.equal(last(), choice); tools.tap(); assert.match(last(), /French and English/);
});

test('glasses: a hold in the middle of a turn that a tap began does not end it', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, sent, listens }) => {
    page.tap(); await page.until('listening', () => /Tap: translate/.test(last())); page.audio([1]); await page.wait(1600); page.hold(); await page.wait(450); page.letGo(); await page.wait(50);
    if (!listens() || sent('interpret-hear') || !/Tap: translate/.test(last())) throw new Error('it says: ' + last());
  }) });
  assert.deepEqual(mic(r), [true]);
});

// ---- a tap that was meant for the screen before ----
const STEPS = { kind: 'steps', do: 'start', title: 'Pancakes', need: [], steps: [{ text: 'Mix flour and milk.', seconds: 0 }, { text: 'Turn it over.', seconds: 0 }], lang: 'en' };
const WHY = { kind: 'steps', do: 'answer', ask: 'why', answer: 'Gluten needs time.', lang: 'en' };
const TALK_ABOUT = { kind: 'stage', do: 'open', lang: 'en', talk: { id: 'aaaaaaaaaaaa', title: 'Update', kind: 'points', minutes: 0, text: 'Welcome everyone\nNext steps' } };
const PRACTICE = { kind: 'practice', about: 'Asking for a raise', who: 'Your boss', role: 'the boss', opener: 'You wanted to see me?', turns: 5, cloud: '', mark: '', lang: 'en' };
/** As opened(), with ways to ask: asks(tool or null, reply) by typing, says() by speaking with a tap at the end, free() once nothing is on its way. */
const scene = (then) => opened(`async (page, more) => {
  const says = page.says = (text) => page.until(text, () => more.last()?.includes(text));
  const answers = (tool, reply = 'Paris is it.') => { page.opts.tool = tool; page.opts.reply = reply; };
  const speak = async () => { const n = page.drawn().length; page.hold(); await page.until('listening', () => page.drawn().slice(n).some((t) => t.startsWith('Listening'))); page.audio([1, 2]); await page.wait(420); page.letGo(); await page.wait(410); };
  const asks = async (tool, reply) => { answers(tool, reply); await askText('cap'); await page.wait(20); };
  await (${then})(page, { ...more, says, speak, answers, asks });
}`);

test('glasses: a tap to stop the answer that comes just after the captions have opened does not switch their microphone on', async () => {
  const captions = { kind: 'captions', do: 'start', listen: false, lang: 'en' };
  for (const [slow, late] of [[0, 150], [0, 900], [700, 500]]) {          // slow: ms until the glasses show the first screen of the captions
    const r = await runPage({ tool: captions, lateTaps: true, slow, late, steps: async (page) => {
      const last = () => page.drawn().at(-1);
      page.draw = async (c) => { if (c.startsWith('Captions')) await page.wait(page.opts.slow); return true; };
      page.tap(); await page.until('listening', () => /^Listening/.test(last())); page.audio([1, 2]); page.tap();
      await page.until('the question whether it is all right', () => last().includes('Ask the people around you first'));
      await page.wait(page.opts.late); page.tap(); await page.wait(300);
      if (page.calls('audioControl').filter((c) => c.data.isOpen).length !== 1) throw new Error('it listens: ' + last());
      await page.wait(1500); page.tap(); await page.until('a tap after reading it', () => last().includes('MIC ON'));
    } });
    assert.deepEqual(mic(r), [true, false, true]);
  }
});

test('glasses: a late tap to stop leaves the answer about a step, an answer over the steps, and a new timer as they are', async () => {
  const late = (tool, reply, now) => runPage({ tool: STEPS, lateTaps: true, steps: scene(`async (page, { last, asks }) => {
    await asks(${JSON.stringify(tool)}, ${JSON.stringify(reply)}); await page.wait(80); page.tap(); await page.wait(150);
    if (!${now}.test(last())) throw new Error('it says: ' + last());
    await page.wait(400); page.tap(); await page.until('a later tap counts', () => !${now}.test(last()));
  }`) });
  await late(WHY, '', /Gluten needs time/); await late(null, 'Paris is it.', /Paris is it/); await late(TIMER(300), '', /^Tea/);
});

test('glasses: a tap to send that comes just after the time was up does not stop the answer', async () => {
  const r = await runPage({ listenMs: 400, lateTaps: true, asks: [[[{ heard: 'why' }, 300], [{ done: true, heard: 'why', reply: 'Because.' }, 50]]], steps: async (page) => {
    page.tap(); await page.until('listening', () => /^Listening/.test(page.drawn().at(-1))); page.audio([1, 2]);
    await page.until('sent', () => page.asked().length === 1); await page.wait(100); page.tap();
    await page.until('the answer', () => page.drawn().at(-1).endsWith('Because.'));
  } });
  assert.deepEqual(r.stopped ?? [], []); assert.deepEqual(mic(r), [true, false]);
});

test("tools: Even's menu also takes back a tap on steps, a focus session, breathing and cards", () => {
  const drawn = []; let t = 1e6;
  const tools = makeTools({ draw: (s) => drawn.push(s), now: () => t }), last = () => drawn.at(-1);
  const same = (tool, changed, ready = () => {}) => { tools.take(tool); ready(); const was = last(); t += 1000; tools.tap(); assert.match(last(), changed); tools.untap(); t += 100; tools.tick(); return was; };
  const timed = { ...STEPS, steps: [{ text: 'Cook it.', seconds: 120 }, { text: 'Turn it over.', seconds: 0 }] };
  let was = same(timed, /Timer: 2:00 left/, () => tools.down()); assert.equal(last(), was); assert.equal(tools.note.includes('up at'), false, 'and no timer runs');
  tools.take(STEPS); tools.take(WHY); tools.tap(); assert.doesNotMatch(last(), /Gluten/); tools.untap(); assert.match(last(), /Gluten needs time/);
  same({ kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' }, /paused/i); assert.doesNotMatch(last(), /paused/i);
  same({ kind: 'breathe', pattern: [4, 0, 6, 0], breaths: 6, lang: 'en' }, /paused/i); assert.doesNotMatch(last(), /paused/i); tools.close();
  const cards = { kind: 'cards', do: 'start', title: 'Spanish', cards: [['gato', 'cat'], ['perro', 'dog']], lang: 'en' };
  was = same(cards, /gato[^]*cat|perro[^]*dog/); assert.equal(last(), was);
  // the second of two timers, opened from the list and paused
  tools.take(TIMER(300)); tools.take({ ...TIMER(60), label: 'egg' }); tools.down(); tools.tap(); tools.tap(); assert.match(last(), /paused/); tools.untap(); assert.doesNotMatch(last(), /paused/);
});

test("tools: what a yes does on the computer waits until the tap was surely not the first half of Even's menu", async () => {
  const { tools, posts, seen, last, answer } = waiting();
  const ask = { kind: 'connect', id: 'a', connector: 'Calendar', title: 'Add lunch', lines: [], lang: 'en' };
  tools.take(ask); seen.t += 1000; const was = last(); tools.tap(); assert.notEqual(last(), was); assert.deepEqual(posts, []);
  tools.untap(); assert.equal(last(), was); await answer(false); assert.deepEqual(posts, []); assert.equal(last(), was);
  tools.tap(); await answer(false); assert.equal(last(), was, 'also when a swipe came in between'); tools.tap(); await answer(true); assert.deepEqual(posts, ['connect-yes']);
  tools.take(ask); seen.t += 1000; tools.tap(); tools.close(); await answer(true); assert.deepEqual(posts, ['connect-yes', 'connect-no'], 'a double tap is a no');
  tools.take({ kind: 'app', do: 'delete', ticket: 'x', name: 'Pong', lang: 'en' }); seen.t += 1000; tools.tap(); await answer(false); assert.ok(!posts.includes('app-delete'));
  tools.tap(); await answer(true); assert.ok(posts.includes('app-delete'));
});

test("glasses: Even's menu over the first screen of the captions leaves the microphone off", async () => {
  const r = await runPage({ tool: { kind: 'captions', do: 'start', listen: false, lang: 'en' }, steps: scene(`async (page, { listens, says }) => {
    await says('Tap: start'); page.tap(); await says('MIC ON'); page.hold(); await page.until('off', () => !listens()); page.letGo(); await page.wait(100);
  }`) });
  assert.deepEqual(mic(r), [true, false]); assert.doesNotMatch(drawn(r).at(-1), /MIC ON/);
});

// ---- holding inside a tool that takes speech ----
test('glasses: holding in a practice answers there, a short one is not sent, and the Talk button answers too', async () => {
  const r = await runPage({ tool: PRACTICE, do: { 'practice-hear': { heard: 'I want a raise' }, 'practice-reply': { reply: 'Why now?' } }, steps: scene(`async (page, { last, says, sent, listens }) => {
    page.hold(); await says('Let go to send'); page.audio([1, 2, 3]); page.letGo(); await says('Hold, speak, then let go'); if (listens() || sent('practice-hear')) throw new Error('sent');
    page.hold(); await says('Let go to send'); page.audio([4, 5, 6]); await page.wait(450); page.letGo(); await says('Why now?');
    document.getElementById('b').onclick(); await says('Tap when you are done'); page.audio([7, 8]); document.getElementById('b').onclick(); await page.until('sent', () => sent('practice-hear') === 2);
  }`) });
  assert.deepEqual(r.fetches.filter((f) => f.route === 'do/practice-hear').map((f) => f.body), [[4, 5, 6], [7, 8]]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

test('tools: a hold answers the question of a decision; under the finished list it asks as ever', () => {
  let mic = false; const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), hear: async () => { mic = true; return true; }, deaf: () => { mic = false; } });
  tools.take({ kind: 'decide', topic: 'The job', options: [], lang: 'en' }); assert.equal(tools.listens, true);
  assert.equal(tools.hold(), true); assert.equal(mic, true); assert.equal(tools.letGo(), true); assert.equal(mic, false); assert.match(drawn.at(-1), /Hold, speak, then let go/);
  while (/skip/.test(drawn.at(-1)) || /Hold, speak/.test(drawn.at(-1))) tools.typed('because it is near');
  tools.tap(); assert.match(drawn.at(-1), /matters most/i); assert.equal(tools.hold(), false); assert.equal(tools.talk(), false); assert.equal(tools.listens, false);
});

// ---- screens the glasses did not take, and screens that are over ----
test('glasses: an alarm whose screen was lost is not drawn again over the answer once it was stopped', async () => {
  const r = await runPage({ tool: TIMER(2), steps: scene(`async (page, { last, asks, says }) => {
    await asks(null); await says('Paris is it.'); let lose = 1;
    page.draw = async (c) => { if (c.includes("Time's up") && lose-- > 0) { await page.wait(400); return false; } return true; };
<<<<<<< ours
    await says("Time's up"); await page.wait(700); page.tap(); await page.wait(1500);
||||||| base
    await says("Time's up"); await page.wait(150); page.tap(); await page.wait(1500);
=======
    await says("Time's up"); await page.wait(750); page.tap(); await page.wait(1500);
>>>>>>> theirs
  }`) });
  assert.match(drawn(r).at(-1), /Paris is it\./);
});

test('glasses: a timer that was waiting to be drawn does not cover "New conversation"', async () => {
  const r = await runPage({ tool: TIMER(300), drawDelayMs: 500, steps: scene(`async (page) => {
    await page.wait(600); page.swipeUp(); page.swipeUp(); await page.wait(100); page.menu(5); await page.wait(3500);
  }`) });
  assert.equal(drawn(r).at(-1), 'New conversation.\nTap to talk.');
});

test('glasses: the end of an answer that was lost on the way is drawn again, and until then nothing says that it is whole', async () => {
  const r = await runPage({ asks: [[[{ heard: 'may I', turn: 't1' }, 0], [{ answer: 'Yes' }, 0], [{ done: true, heard: 'may I', turn: 't1', reply: 'Yes, but not with aspirin.' }, 900]]], steps: async (page) => {
    let lose = 2; page.draw = async (c) => !(c.includes('aspirin') && lose-- > 0);
    await page.until('ready', () => page.drawn().length > 0); askText('may I');
    await page.until('the loss', () => lose === 1); await page.wait(100);
    if (/more/.test(page.screen().bottom)) throw new Error('it looks finished: ' + page.screen().bottom);
    await page.until('the whole answer', () => (page.arrived ?? []).at(-1) === 'Yes, but not with aspirin.'); await page.until('its last line', () => /tell me more/.test(page.screen().bottom));
  } });
  assert.match(drawn(r).at(-1), /Yes, but not with aspirin\.$/);
});

test('glasses: a lost answer that waits to be drawn again does not come back over something newer', async () => {
  const r = await runPage({ steps: scene(`async (page, { says, asks }) => {
    let lost = 0; page.draw = async (c) => !(c.includes('Paris') && ++lost <= 3);
    asks(null); await page.until('the answer lost for the third time', () => lost === 3); page.menu(5); await says('New conversation.'); await page.wait(1500);
    if (lost !== 3) throw new Error('the answer was drawn again');
  }`) });
  assert.equal(drawn(r).at(-1), 'New conversation.\nTap to talk.');
});

test('glasses: when they do not show "Listening...", the microphone goes off, nothing is sent, and the phone says why', async () => {
  const lost = await runPage({ steps: async (page) => {
    await page.until('ready', () => page.drawn().length > 0); page.draw = async (c) => !c.includes('Listening');
    page.tap(); await page.until('off', () => page.calls('audioControl').length === 2); await page.wait(200);
  } });
  assert.deepEqual(mic(lost), [true, false]); assert.match(lost.elements.st.textContent, /did not show that the microphone was on/); assert.equal(drawn(lost).at(-1), 'Recording stopped.\nTap to talk.');
  const once = await runPage({ steps: async (page) => {
    await page.until('ready', () => page.drawn().length > 0); let lose = 1; page.draw = async (c) => !(c.includes('Listening') && lose-- > 0);
    page.tap(); await page.until('shown at the second try', () => (page.arrived ?? []).some((t) => t.includes('Listening'))); await page.wait(500);
  } });
  assert.deepEqual(mic(once), [true]);
});

test('glasses: "Recording stopped" never covers a new recording, however slow the display is', async () => {
  for (const off of ['hold', 'doubleTap']) {
    const r = await runPage({ off, micDelayMs: 40, offDelayMs: 40, steps: async (page) => {
      await page.until('ready', () => page.drawn().length > 0); await page.wait(50);
      page.draw = async () => { await page.wait(900); return true; };
      page.tap(); await page.until('listening', () => /^Listening/.test(page.drawn().at(-1))); await page.wait(20);
      page[page.opts.off](); page.letGo(); await page.wait(450); page.tap(); await page.wait(3200);
    } });
    assert.deepEqual(mic(r), [true, false, true], off); assert.equal(drawn(r).at(-1), 'Listening...\nTap to send.', off);
  }
});

// ---- what the display says is what a touch does ----
test('glasses: "Shorter" from the menu over a step leaves the last answer alone, says so, and the tool is back', async () => {
  const r = await runPage({ tool: null, asks: [[[{ done: true, heard: 'cap', turn: 't1', reply: 'Paris is it.' }, 0]], [[{ done: true, heard: 'steps', reply: '', tool: STEPS }, 0]], [[{ done: true, heard: 'why', reply: '', tool: WHY }, 0]]], steps: scene(`async (page, { last, says }) => {
    await askText('steps'); await says('1/2'); await askText('why'); await says('Gluten'); await page.wait(50);
    page.menu(1); await says("The menu can't change this screen."); await says('Gluten');
  }`) });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-again')).length, 0);
});

/** How long the message of "Shorter" stays: from the moment it is drawn until something covers it. */
const NOT_THIS = "The menu can't change this screen.", BREATHE = { kind: 'breathe', pattern: [4, 0, 6, 0], breaths: 6, lang: 'en' };
const stays = (ready, least, most, next, before = 50) => scene(`async (page, { last, says }) => {
  await page.wait(${before}); await says(${JSON.stringify(ready)}); await page.wait(50); page.menu(1); await says(${JSON.stringify(NOT_THIS)}); const from = performance.now();
  page.foregroundEnter();
  await page.until('the tool', () => !last().includes(${JSON.stringify(NOT_THIS)})).catch(() => {}); await page.until('the tool', () => !last().includes(${JSON.stringify(NOT_THIS)}));
  const ms = performance.now() - from; if (ms < ${least} || ms > ${most}) throw new Error('it stayed for ' + ms + ' ms');
  if (!${next}.test(last())) throw new Error('then it says: ' + last());
}`);

test('glasses: "Shorter" over a running timer, an alarm or breathing: the message can be read for 3 seconds, unless a timer goes off', async () => {
  await Promise.all([
    runPage({ tool: BREATHE, steps: stays('Breathe in', 2700, 4500, /breaths left/, 2500) }),
    runPage({ tool: TIMER(50), steps: stays('Tea', 2700, 4500, /^Tea/) }),
    runPage({ tool: TIMER(1), steps: stays("Time's up", 2700, 4500, /Time's up/) }),
    runPage({ tool: TIMER(1), steps: stays('Tea', 0, 2500, /Time's up/) }),
  ]);
});

test("glasses: a touch while \"The menu can't change this screen\" is there only brings the tool back: it is no yes", async () => {
  const CONNECT = { kind: 'connect', id: 'a', connector: 'Calendar', title: 'Add lunch', lines: [], lang: 'en' };
  const pages = [];
  for (const [tool, ready, yes, no] of [[NOTE('forget'), 'Tap: forget', 'kept-forget', 'It stays kept'], [CONNECT, 'Tap: do it', 'connect-yes', 'Not done']]) {
    const begin = `await says('${ready}'); await page.wait(700); page.menu(1); await says(${JSON.stringify(NOT_THIS)});`;
    for (const touch of ['tap', 'hold', 'swipeUp', 'swipeDown']) pages.push(runPage({ tool, lateTaps: true, steps: scene(`async (page, { last, says, sent }) => {
      ${begin} await page.wait(500); page.${touch}(); page.letGo(); await says('${ready}'); await page.wait(1700);
      if (sent('do/${yes}') || page.calls('audioControl').length || !last().includes('${ready}')) throw new Error('it says: ' + last());
      if ('${touch}' === 'tap') { page.tap(); await page.wait(100); if (last().includes('${ready}')) throw new Error('a tap on the question counts'); await page.wait(1600); if (!sent('do/${yes}')) throw new Error('a yes to the question itself'); }
    }`) }));
    // the tool comes back by itself in the moment of the tap; and a double tap is a no, which is shown
    pages.push(runPage({ tool, lateTaps: true, steps: scene(`async (page, { says, sent }) => { ${begin} await says('${ready}'); await page.wait(60); page.tap(); await page.wait(1700); if (sent('do/${yes}')) throw new Error('a late tap was a yes'); }`) }));
    pages.push(runPage({ tool, lateTaps: true, steps: scene(`async (page, { says, sent }) => { ${begin} page.doubleTap(); await page.wait(500); await says('${no}'); if (sent('do/${yes}')) throw new Error('yes'); }`) }));
  }
  await Promise.all(pages);
});

test('glasses: with steps waiting behind, a tap talks where the display says so, and goes back to the step from an answer', async () => {
  const talks = `const n = page.calls('audioControl').filter((c) => c.data.isOpen).length; page.tap(); await page.until('listening', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === n + 1);`;
  await runPage({ tool: STEPS, steps: scene(`async (page, { last, says, asks, speak, answers }) => {
    page.menu(5); await says('New conversation.'); await page.wait(50); { ${talks} }
    page.doubleTap(); await says('1/2'); await page.wait(50);
    page.opts.askDelayMs = 900; answers(null); askText('cap'); await says('Thinking'); await page.wait(50); page.tap(); await says('Stopped.'); await page.wait(50); { ${talks} }
    page.doubleTap(); await says('1/2'); page.opts.askDelayMs = 0; await page.wait(50);
    await asks(null); await says('Paris is it.'); page.tap(); await says('1/2');
  }`) });
  // the message that nothing was heard, also in Chinese and with more under it the second time
  for (const lang of ['en', 'zh']) await runPage({ tool: STEPS, steps: scene(`async (page, { last, says, asks }) => {
    if ('${lang}' === 'zh') { page.opts.answer = { heard: '首都', reply: '巴黎。', lang: 'zh' }; page.tap(); await says('Listening'); page.audio([1]); page.tap(); await says('巴黎'); await page.wait(50); page.tap(); await says('1/2'); }
    page.opts.answer = { heard: '', silent: true, reply: "I didn't hear anything." };
    for (let i = 0; i < 3; i++) { ${talks} await page.until('listening', () => /Listening|正在听/.test(last())); page.audio([1]); page.tap(); await page.until('silence', () => /I heard nothing|没有听到/.test(last())); await page.wait(50); }
  }`) });
});

test('glasses: "Up: last answer" brings the last answer, also with a paused talk behind it; on the first screen a swipe down opens the first line', async () => {
  await runPage({ tool: TALK_ABOUT, steps: scene(`async (page, { last, says, asks, answers }) => {
    page.swipeDown(); await page.wait(50); page.tap(); await says('Welcome everyone'); page.doubleTap(); await says('Paused');
    for (let i = 0; i < 6 && !last().includes('> Leave it for now'); i++) { page.swipeDown(); await page.wait(60); }
    page.tap(); await says('Talk paused'); await page.wait(50); await asks(null); await says('Paris is it.');
    page.opts.askDelayMs = 900; askText('cap'); await says('Thinking'); await page.wait(50); page.tap(); await says('Stopped.'); await page.wait(100);
    if (page.screen().bottom !== 'Up: last answer') throw new Error('the bottom line: ' + page.screen().bottom);
    page.swipeUp(); await says('Paris is it.');
    page.opts.askDelayMs = 0; await asks(${JSON.stringify(TIMER(300))}); await says('Tea'); await page.wait(50); page.doubleTap(); await says('Local AI ready'); await page.wait(100);
    if (!/paused/i.test(last()) || page.screen().bottom !== 'Down: open   Up: last answer') throw new Error('the first screen: ' + last() + ' / ' + page.screen().bottom);
    // the timer is the first of the two lines, so a swipe down opens that
    page.swipeDown(); await page.until('the timer', () => last().startsWith('Tea') && !last().includes('Local AI'));
  }`) });
});

test('tools: a question asked while a timer rings over the steps is about the step, and a tap goes back to it', () => {
  const drawn = []; let t = 1e6; const tools = makeTools({ draw: (s) => drawn.push(s), now: () => t });
  tools.take(TIMER(5)); tools.take(STEPS); t += 6000; tools.tick(); assert.match(drawn.at(-1), /Time's up/);
  tools.away(); assert.equal(tools.about?.kind, 'steps'); assert.equal(tools.tap(), true); assert.match(drawn.at(-1), /^1\/2/);
});

test("glasses: a hold after a tap that did nothing does not take back the tap before it", async () => {
  // a late tap on an answer
  await runPage({ tool: LIST, lateTaps: true, steps: scene(`async (page, { last, says, asks }) => {
    await page.wait(500); page.tap(); await says('1/3'); await asks(null); await says('Paris is it.'); await page.wait(50); page.tap(); await page.wait(100); page.hold(); page.letGo(); await page.wait(1300);
    await asks(${JSON.stringify({ ...LIST, do: 'show' })}); await says('Shopping list'); if (!last().includes('1/3')) throw new Error('it says: ' + last());
  }`) });
  // a tap that only took the menu's message away
  await runPage({ tool: LIST, steps: scene(`async (page, { last, says }) => {
    page.tap(); await says('1/3'); page.menu(1); await says("The menu can't change this screen."); page.tap(); await says('Shopping list'); page.hold(); page.letGo(); await page.wait(200);
    if (!last().includes('1/3')) throw new Error('it says: ' + last());
  }`) });
  // and any other tap that no tool was given, or a tap from before a question
  const tools = makeTools({ draw: (s) => { tools.text = s; } });
  tools.take(LIST); tools.tap(); assert.match(tools.text, /1\/3/); tools.clicked(); tools.untap(); assert.match(tools.text, /1\/3/);
  tools.tap(); assert.match(tools.text, /2\/3/); tools.away(); tools.untap(); tools.take({ ...LIST, do: 'show' }); assert.doesNotMatch(tools.text, /1\/3/);
});

test('glasses: a tap to stop that comes just after a failure or "I didn\'t hear anything" does not switch the microphone on', async () => {
  const runs = [[{ askError: 'The model did not answer.' }, 'did not answer'], [{ answer: { heard: '', silent: true, reply: "I didn't hear anything." } }, 'I heard nothing']].map(async ([more, text]) => {
    const r = await runPage({ ...more, askDelayMs: 300, lateTaps: true, steps: `async (page) => {
      const last = () => page.drawn().at(-1); await page.until('ready', () => last()?.includes('Tap to talk'));
      page.tap(); await page.until('listening', () => /^Listening/.test(last())); page.audio([1, 2]); page.tap();
      await page.until('the message', () => last().includes(${JSON.stringify(text)})); await page.wait(60); page.tap(); await page.wait(300);
      if (page.calls('audioControl').filter((c) => c.data.isOpen).length !== 1) throw new Error('it listens: ' + last());
      await page.wait(1100); page.tap(); await page.until('a tap after reading it', () => /^Listening/.test(last()));
    }` });
    assert.deepEqual(mic(r), [true, false, true]);
  });
  // after a tap that stopped the question, the next one talks at once
  runs.push(runPage({ askDelayMs: 900, lateTaps: true, steps: scene(`async (page, { says, listens }) => { askText('cap'); await says('Thinking'); await page.wait(50); page.tap(); await says('Stopped.'); await page.wait(60); page.tap(); await page.until('listening', listens); }`) }));
  await Promise.all(runs);
});

test('glasses: nothing that was lost is drawn over the question whether to leave; it is drawn once the person stays', async () => {
  const r = await runPage({ steps: scene(`async (page, { last, says }) => {
    page.menu(5); await says('New conversation'); await page.wait(50); page.tap(); await says('Listening'); let lose = 1; page.draw = async (c) => !(c.includes('Local AI ready') && lose-- > 0);
    page.doubleTap(); await says('Local AI ready'); page.doubleTap(); await page.until('asked to leave', () => page.calls('shutDownPageContainer').length === 1); await page.wait(1500);
    document.getElementById('found').textContent = String((page.arrived ?? []).some((t) => t.includes('Local AI ready')));
    page.foregroundEnter(); await page.until('drawn again', () => (page.arrived ?? []).some((t) => t.includes('Local AI ready')));
  }`) });
  assert.equal(r.elements.found.textContent, 'false');
});
