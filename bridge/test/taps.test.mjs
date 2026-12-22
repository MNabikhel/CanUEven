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
  const last = () => page.drawn().at(-1), sent = (what) => page.sent(what);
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
    page.hold(); await page.until('listening', () => /Listening[^]*Let go: translate/.test(last())); page.audio([1, 2, 3]); page.letGo(); await page.wait(50);
    if (listens() || sent('interpret-hear') || !/too short/.test(last())) throw new Error('after a short hold: ' + last());
    page.hold(); await page.until('listening again', () => /Let go: translate/.test(last())); page.audio([4, 5, 6]); await page.wait(450); page.letGo(); page.tap();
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
    page.tap(); await page.until('the yes', () => /Tap, let one/.test(last())); page.hold(); await page.until('asked again', () => /sent to\nOpenAI/.test(last()));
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
  tools.take(TIMER(5)); t += 6000; tools.tick(); assert.match(drawn.at(-1), /Time's up/); tools.tap(); tools.untap(); tools.tick(); assert.equal(tools.open, 'timer'); assert.match(drawn.at(-1), /Time's up/);
  tools.tap();
  const note = (what) => ({ kind: 'kept', do: what, id: 'n1', text: 'the car is on level 3', items: [{ id: 'n1', text: 'the car is on level 3', at: t }], lang: 'en' });
  tools.take(note('forget')); t += 1000; tools.tap(); await settle(); assert.deepEqual(posts, [], 'a note is deleted only when no hold has followed');
  menu(); await settle(); assert.deepEqual(posts, []); assert.match(drawn.at(-1), /Forget this\?/);
  tools.take(note('keep')); t += 1000; tools.tap(); await settle(); assert.deepEqual(posts, ['kept-yes']); menu(); await settle(); assert.deepEqual(posts, ['kept-yes', 'kept-no']); assert.match(drawn.at(-1), /Not kept/);
});

test('glasses: a timer that rings while the app is away stays on the display, and what it covered does not say "Listening"', async () => {
  const r = await runPage({ tool: TIMER(2), steps: opened(async (page, { last }) => {
    page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); page.tap(); await page.until('listening', () => last().startsWith('Listening'));
    page.foregroundExit(); await page.until('the alarm', () => last().includes("Time's up!")); page.foregroundEnter(); await page.wait(100);
    if (!last().includes("Time's up!")) throw new Error('covered by: ' + last());
    page.tap(); await page.until('what was there before', () => last() === 'Recording stopped.\nTap to talk.');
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
  assert.equal(drawn(off).at(-1), 'Recording stopped.\nTap to talk.');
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
  assert.equal(tools.open, 'interpreter'); assert.match(drawn.at(-1), /Spanish > English/); assert.equal(sheet.text, 'Hola'); assert.equal(sheet.on, undefined);
  // also when a timer rang over the picture meanwhile
  tools.take(TIMER(5)); tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); t += 6000; tools.tick(); assert.equal(tools.open, 'timer');
  tools.tap(); assert.equal(tools.open, 'photo'); tools.close(); assert.equal(tools.open, 'interpreter'); assert.equal(sheet.text, 'Hola');
  tools.close(); assert.equal(tools.open, '', 'and nothing is left under it');
  tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); tools.away(); assert.equal(sheet, null); assert.equal(tools.open, '');
});

test('a timer that rings only covers the interpreter for a moment: typing still goes there, and a hold does not end it', async () => {
  let t = 1e6, sheet; const posts = [], tools = makeTools({ draw() {}, now: () => t, sheet: (what) => { sheet = what; }, post: async (name, body) => { posts.push(body.text); return { text: 'Hola', parts: [] }; } });
  tools.take(TIMER(5)); tools.take(TALK); t += 6000; tools.tick(); assert.equal(tools.open, 'timer');
  assert.ok(sheet, 'its large letters stay'); assert.equal(tools.hold(), true); assert.equal(tools.typed('Hello'), true); assert.deepEqual(posts, ['Hello']);
  tools.tap(); assert.equal(tools.open, 'interpreter');
});

test('the tip that a double tap leaves is not shown where a double tap does something else', async () => {
  const about = () => ({ mandarin: false }), load = async () => '{"asked":true,"tips":{"hold":-1,"timer":-1,"help":-1,"list":-1,"forget":-1}}', A = 'Q: why\n\nBecause.';
  const f = makeFirst({ load, about }); await f.start();
  assert.equal(f.answered(A, { heard: 'why', picture: true }), A);
  const own = 'Double tap: forget the picture.'; assert.equal(f.answered(own, { heard: 'why' }), own);
  for (let i = 0; i < 2; i++) assert.match(f.answered(A, { heard: 'why' }), /double tap on an answer to leave/, 'leaving it out did not count as shown');
  assert.match(html, /answered\(text, \{[^}]*picture: pictured \}\)/);
});

test('the interpreter says "Listening..." in Chinese too: that is the word the answers about the microphone name', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), hear: async () => true });
    tools.take({ ...TALK, lang }); tools.tap(); await new Promise((r) => { setTimeout(r, 0); });
    assert.match(drawn.at(-1), /\nListening\.\.\.\n/, lang);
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
  tools.take(TIMER(5)); tools.take(TALK); tools.tap(); await settle(); tools.tap(); assert.match(last(), /Reading the words/);
  seen.t += 6000; tools.tick(); tools.tap(); assert.equal(tools.open, 'interpreter'); tools.untap(); await answer(false); tools.tick(); assert.match(last(), /Time's up/);
  tools.tap(); assert.match(last(), /microphone went off/); assert.deepEqual(posts, []);
});

test("glasses: a timer that rings while the microphone is going off is not covered by 'Recording stopped'", async () => {
  const pages = [];
  for (const [away, says] of [['page.hold()', 'Recording stopped'], ['page.foregroundExit(); page.foregroundEnter()', 'Recording stopped'], ['page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false })', 'taken off'],
    ['page.doubleTap()', '']]) {
    const steps = opened(`async (page, { last }) => {
      page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); await page.wait(1000); page.tap(); await page.until('listening', () => last().startsWith('Listening'));
      ${away}; await page.until('the alarm', () => last().includes("Time's up!")); await page.wait(1800);
      if (!last().includes("Time's up!")) throw new Error('covered by: ' + last());
      if (!document.getElementById('st').textContent.includes(${JSON.stringify(says)})) throw new Error('the phone says: ' + document.getElementById('st').textContent);
      page.tap(); await page.until('what was there before', () => last() === 'Recording stopped.\\nTap to talk.');
    }`);
    pages.push(runPage({ tool: TIMER(2), offDelayMs: 2500, steps }));
  }
  // the hold itself begins the recording, and the menu or a short hold ends it
  for (const [ends, says] of [['page.foregroundEnter()', 'Recording stopped'], ['page.letGo()', 'too short']]) {
    pages.push(runPage({ tool: TIMER(2), offDelayMs: 2500, steps: opened(`async (page, { last }) => {
      page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); await page.wait(1000); page.hold(); await page.until('listening', () => last().startsWith('Listening'));
      ${ends}; await page.until('the alarm', () => last().includes("Time's up!")); await page.wait(1800);
      if (!last().includes("Time's up!")) throw new Error('covered by: ' + last());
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
  tools.take({ kind: 'touch', do: 'help', lang: 'en', items: [{ say: 'Quiz me', about: 'a quiz', lines: ['Say quiz me about rivers.'] }] }); const list = last();
  tools.tap(); assert.match(last(), /about rivers/); tools.untap(); assert.equal(last(), list);
  tools.take({ ...TALK, do: 'choose', languages: [TALK.them, { ...TALK.them, code: 'fr', name: 'French' }] }); tools.down(); const choice = last(); assert.match(choice, /> French/);
  tools.tap(); assert.match(last(), /French > English/); tools.untap(); assert.equal(last(), choice); tools.tap(); assert.match(last(), /French > English/);
});

test('glasses: a hold in the middle of a turn that a tap began does not end it', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, sent, listens }) => {
    page.tap(); await page.until('listening', () => /Tap: translate/.test(last())); page.audio([1]); await page.wait(1600); page.hold(); await page.wait(450); page.letGo(); await page.wait(50);
    if (!listens() || sent('interpret-hear') || !/Tap: translate/.test(last())) throw new Error('it says: ' + last());
  }) });
  assert.deepEqual(mic(r), [true]);
});
