// "I just watered the plants" on the phone and the glasses: the picture of the app that did it, how long it
// stays, "undo", and that what was there before is back (glasses/app.js, glasses/index.js, app.html). The computer
// is a stand-in here, and the clock is made up; what the computer really does is in hears.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';
import { menuFor } from '../glasses/card.js';
import { runPage } from './page.mjs';

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => { setTimeout(r, 0); }); };
const PLANTS = { id: 'last-time', name: 'Last Time' }, OTHER = { id: 'habits', name: 'My Habits' };
const seen = (words, bottom) => ({ lines: [words, '', bottom], picture: { shapes: [{ text: words }], bottom, words } });
const visit = (more = {}) => ({ kind: 'app', do: 'visit', lang: 'en', app: PLANTS, view: { ...seen('Plants: now', 'Tap: open   Up: undo'), home: null, reminders: [] }, ticket: 'T', ...more });
const LOOK = visit({ view: seen('Plants: now', 'Tap: open'), ticket: '' });
const BACK = { ok: true, view: { ...seen('Plants: Monday', 'Taken back'), home: null, reminders: [] } };
const LIST = { kind: 'list', do: 'start', title: 'Shopping', items: ['milk', 'eggs'], lang: 'en' };
const TIMER = { kind: 'timer', do: 'start', seconds: 300, label: 'tea', lang: 'en' };

/** The tools with a page and a computer that are both made up. slow: the display shows a screen only when see() is called. */
function setUp({ slow = false, before, answers = {} } = {}) {
  const it = { t: 1e6, shown: '', picture: null, posts: [], said: [], waits: {}, looks: [] };
  const reply = { 'app-open': (b) => ({ view: { id: `s-${b.id}-${it.posts.filter((p) => p[0] === 'app-open').length}`, n: 1, lines: [`open ${b.id}`], reminders: [] } }), 'app-undo': () => structuredClone(BACK), 'app-due': () => ({ text: 'water them', name: 'Last Time', lang: 'en' }), ...answers };
  it.tools = makeTools({
    confirms: true, now: () => it.t, say: (s) => it.said.push(s), current: () => it.shown, ...(before ? { before: () => before(it) } : {}),
    draw: (text, full, picture) => { it.shown = text; it.picture = picture ?? null; if (!slow) queueMicrotask(it.see); },
    home: (under) => { it.shown = under || 'HOME'; it.picture = null; },
    get: (name) => (name === 'app-reminders' ? Promise.resolve(it.there?.() ?? { reminders: [] }) : new Promise((r) => { if (name.startsWith('app-look')) it.looks.push(r); })),
    post: async (name, body) => { it.posts.push([name, body]); if (it.waits[name]) await it.waits[name]; return reply[name] ? reply[name](body) : {}; },
  });
  it.see = () => it.tools.shown(it.shown, it.picture ?? undefined);
  it.sent = (name) => it.posts.filter((p) => p[0] === name).map((p) => p[1]);
  it.hold = (name) => { let go; it.waits[name] = new Promise((r) => { go = r; }); return () => { delete it.waits[name]; go(); }; };
  /** So many seconds go by, with a tick in each. */
  it.pass = async (s) => { for (let i = 0; i < s; i++) { await settle(); it.t += 1000; it.tools.tick(); } await settle(); };
  /** A question is asked, and this is its answer. */
  it.ask = async (tool) => { it.tools.away(); it.shown = 'Thinking...'; await settle(); it.tools.take(tool); await settle(); };
  it.openApp = async (app) => { it.tools.take({ kind: 'app', do: 'run', app, view: { id: `old-${app.id}`, n: 1, lines: [`old ${app.id}`], reminders: [] } }); it.tools.tick(); await settle(); };
  return it;
}

// ---- how long ---------------------------------------------------------------------------------------------------
test('over the first screen: four seconds from when the display has shown it, then the first screen', async () => {
  const p = setUp({ slow: true });
  await p.ask(visit());
  assert.equal(p.shown, 'Plants: now\n\nTap: open   Up: undo'); assert.equal(p.picture.bottom, 'Tap: open   Up: undo');
  await p.pass(20); assert.equal(p.tools.open, 'app', 'the glasses have not shown it yet');
  p.see(); await p.pass(3); assert.equal(p.tools.open, 'app');
  await p.pass(1); assert.equal(p.tools.open, ''); assert.equal(p.shown, 'HOME');
  assert.deepEqual(p.posts, [], 'nothing was undone or opened');
});
test('down, or a double tap, closes it at once', async () => {
  for (const how of ['down', 'close']) { const p = setUp(); await p.ask(visit()); p.tools[how](); assert.equal(p.shown, 'HOME', how); assert.equal(p.tools.open, ''); assert.deepEqual(p.posts, []); }
});

// ---- what was there before ------------------------------------------------------------------------------------------
test('over an answer: the page shows it again, once; without that part of the page it is the first screen', async () => {
  let asked = 0;
  const p = setUp({ before: (it) => { asked++; it.shown = 'The answer'; return true; } });
  await p.ask(visit()); await p.pass(4); assert.equal(p.shown, 'The answer'); assert.equal(asked, 1); assert.ok(!p.said.includes('The answer'));
  await p.pass(3); assert.equal(asked, 1);
  const none = setUp({ before: () => false }); await none.ask(visit()); await none.pass(4); assert.equal(none.shown, 'HOME');
  // other tools close as ever
  await p.ask(LIST); p.tools.close(); assert.equal(p.shown, 'HOME'); assert.equal(asked, 1);
});
test('a visit that nobody saw for minutes brings no answer back: the conversation may be forgotten by then', async () => {
  const p = setUp({ slow: true, before: (it) => { it.shown = 'The answer'; return true; } });
  await p.ask(visit()); await p.pass(70); p.see(); await p.pass(4); assert.equal(p.shown, 'HOME');
});
test('over the same app: opened anew, not told to close, also when its closing is heard before the visit comes', async () => {
  for (const early of [false, true]) {
    const p = setUp(); await p.openApp(PLANTS); assert.ok(p.looks.length);
    p.tools.away(); p.shown = 'Thinking...';
    const closed = async () => { p.looks[0]({ id: 'old-last-time', closed: true, home: null }); await settle(); };
    if (early) { await closed(); assert.equal(p.tools.waiting, true); await p.pass(2); }
    p.tools.take(visit()); await settle(); if (!early) await closed();
    assert.match(p.shown, /Plants: now/); assert.deepEqual(p.sent('app-open'), [], 'not before the visit is over');
    await p.pass(4); assert.equal(p.shown, 'open last-time'); assert.equal(p.tools.open, 'app'); assert.equal(p.sent('app-open').length, 1);
    assert.deepEqual(p.sent('app-close'), []);
    p.tools.close(); assert.equal(p.shown, 'HOME'); await settle(); assert.equal(p.sent('app-close').length, 1);
  }
});
test('over the same app, after only a look: it was never closed, and goes on', async () => {
  const p = setUp(); await p.openApp(PLANTS); await p.ask(LOOK); await p.pass(4);
  assert.equal(p.shown, 'old last-time'); assert.deepEqual(p.posts, []);
});
test('over another app: that one is back as it was, and an answer in front of it comes first', async () => {
  const p = setUp(); await p.openApp(OTHER); await p.ask(visit()); await p.pass(4);
  assert.equal(p.shown, 'old habits'); assert.deepEqual(p.posts, []);
  let answer = true;
  const q = setUp({ before: (it) => { if (answer) it.shown = 'The answer'; return answer; } });
  await q.openApp(OTHER); q.tools.away(); q.shown = 'The answer'; await q.ask(visit()); await q.pass(4);
  assert.equal(q.shown, 'The answer'); assert.equal(q.tools.waiting, true);
  answer = false; q.tools.close(); await settle(); assert.equal(q.shown, 'old habits'); assert.deepEqual(q.posts, []);
});
test('an app that ended by itself during the question does not come back; without a visit neither', async () => {
  const p = setUp(); await p.openApp(OTHER); p.tools.away(); p.looks[0]({ id: 'old-habits', closed: true, home: null }); await settle();
  p.tools.take(visit()); await p.pass(4); assert.equal(p.shown, 'HOME');
  const q = setUp(); await q.openApp(OTHER); q.tools.away(); q.looks[0]({ id: 'old-habits', closed: true, home: null }); await q.pass(12);
  assert.equal(q.tools.waiting, false); assert.deepEqual(q.sent('app-close'), []);
});
test('over a list: the list is back, also with an app further behind', async () => {
  const p = setUp(); await p.ask(LIST); const list = p.shown; await p.ask(visit()); await p.pass(4); assert.equal(p.shown, list); assert.equal(p.tools.open, 'list');
  const q = setUp(); await q.openApp(OTHER); await q.ask(LIST); await q.ask(visit()); await q.pass(4); assert.equal(q.tools.open, 'list');
});
test('a timer that runs on the display is back', async () => {
  const p = setUp(); await p.ask(TIMER); const back = Boolean(p.tools.open); assert.ok(back); p.tools.away();
  const waits = p.tools.waiting; p.tools.take(visit()); await p.pass(4); assert.equal(p.tools.open, waits ? 'timer' : '');
});

// ---- undo -----------------------------------------------------------------------------------------------------------------
test('up: sent once, the time waits for the answer, "Taken back" for two seconds from when it is seen, then away', async () => {
  const p = setUp({ slow: true }), go = p.hold('app-undo');
  await p.ask(visit()); p.see(); await p.pass(1); p.tools.up(); p.tools.up(); await settle();
  assert.deepEqual(p.sent('app-undo'), [{ ticket: 'T', lang: 'en' }]); assert.equal(p.picture.bottom, 'One moment...'); p.see();
  await p.pass(8); assert.equal(p.tools.open, 'app');
  go(); await settle(); assert.equal(p.shown, 'Plants: Monday\n\nTaken back'); assert.match(p.said.at(-1), /Plants: Monday\nTaken back/);
  await p.pass(5); assert.equal(p.tools.open, 'app', 'not seen yet');
  p.see(); p.tools.up(); await p.pass(1); assert.equal(p.tools.open, 'app'); await p.pass(1); assert.equal(p.shown, 'HOME'); assert.equal(p.sent('app-undo').length, 1);
});
test('no yes from the computer: it says so in each language, and never "Taken back"', async () => {
  for (const [lang, text] of [['en', 'Not taken back. Open the app to see.'], ['zh', '撤回失败。请打开应用查看。'], ['zh-Hant', '撤回失敗。請打開應用查看。']]) {
    for (const answer of [() => ({ ok: false }), () => { throw new Error("Can't reach the computer."); }]) {
      const p = setUp({ answers: { 'app-undo': answer } }); await p.ask(visit({ lang })); await p.pass(1); p.tools.up(); await settle();
      assert.ok(p.shown.includes(text), p.shown); assert.equal(p.picture, null);
      await p.pass(3); assert.equal(p.tools.open, 'app'); await p.pass(1); assert.equal(p.shown, 'HOME');
    }
  }
});
test('nothing to undo: up does nothing', async () => {
  const p = setUp(); await p.ask(LOOK); await p.pass(1); p.tools.up(); await settle(); assert.deepEqual(p.posts, []); assert.match(p.shown, /Tap: open$/);
});
test('closed while "undo" is on its way: the app behind it is opened only after it, and so is a tapped one', async () => {
  for (const how of ['close', 'tap']) {
    const p = setUp(), go = p.hold('app-undo'); await p.openApp(PLANTS); await p.ask(visit()); await p.pass(1); p.tools.up(); await settle();
    p.tools[how](); await settle(); assert.match(p.shown, /Opening/, how); assert.deepEqual(p.sent('app-open'), []);
    go(); await settle(); assert.equal(p.shown, 'open last-time'); assert.equal(p.sent('app-open').length, 1);
  }
});

// ---- a tap ---------------------------------------------------------------------------------------------------------------
test('a tap opens the app as an ordinary one; a touch in the first moment was meant for what was there before', async () => {
  const p = setUp({ slow: true }); await p.ask(visit()); p.t += 5000; p.tools.tap(); p.tools.up(); await settle(); assert.deepEqual(p.posts, [], 'not seen yet');
  p.see(); p.t += 500; p.tools.tap(); p.tools.up(); await settle(); assert.deepEqual(p.posts, []);
  p.t += 400; p.tools.tap(); await settle(); assert.deepEqual(p.sent('app-open').map((b) => b.id), ['last-time']); assert.equal(p.shown, 'open last-time');
  p.see(); await p.pass(10); assert.equal(p.tools.open, 'app', 'it stays'); p.tools.close(); await settle(); assert.equal(p.shown, 'HOME'); assert.equal(p.sent('app-close').length, 1);
});
test('the app is deleted meanwhile: the reason of the computer is shown', async () => {
  const p = setUp({ answers: { 'app-open': () => { throw new Error('This app is not here any more.'); } } });
  await p.ask(visit()); await p.pass(1); p.tools.tap(); await settle(); assert.match(p.shown, /not here any more/);
});

// ---- it takes something away: it asks first ------------------------------------------------------------------------------------
const ASKS = visit({ asks: true, view: { ...seen('Plants: now', "Tap: do it   Double tap: don't"), home: null, reminders: [] } });
test('one that takes something away waits for the tap: nothing by itself, nothing by "up", a double tap is no', async () => {
  const p = setUp({ answers: { 'app-said': () => ({ tool: visit() }) } });
  await p.ask(ASKS); await p.pass(1); assert.match(p.shown, /Tap: do it/); p.tools.up(); await p.pass(8); assert.match(p.shown, /Tap: do it/, 'longer than a visit that only tells'); assert.deepEqual(p.posts, []);
  p.tools.close(); await settle(); assert.equal(p.shown, 'HOME'); assert.deepEqual(p.posts, []);
  const q = setUp(); await q.openApp(OTHER); await q.ask(ASKS); await q.pass(25); assert.equal(q.shown, 'old habits', 'unanswered, it goes'); assert.deepEqual(q.sent('app-said'), []);
  const r = setUp({ answers: { 'app-said': () => ({ tool: visit() }) } }), go = r.hold('app-said');
  await r.openApp(PLANTS); await r.ask(ASKS); r.tools.tap(); await settle(); assert.deepEqual(r.sent('app-said'), [], 'too early a tap');
  await r.pass(1); r.tools.tap(); await settle(); r.tools.tap(); await settle(); assert.deepEqual(r.sent('app-said'), [{ ticket: 'T', lang: 'en' }]);
  go(); await settle(); assert.match(r.shown, /Tap: open {3}Up: undo/); await r.pass(4); assert.equal(r.shown, 'open last-time');
});

// ---- what else can happen meanwhile ---------------------------------------------------------------------------------------
test('the line on the first screen and the reminders are taken over, also after "undo"', async () => {
  const home = { app: 'last-time', name: 'Last Time', text: 'plants: now', lang: 'en', until: 9e9 }, p = setUp();
  await p.ask(visit({ view: { ...visit().view, home, reminders: [{ id: 'r', at: 1e6 + 30000 }] } }));
  await p.pass(1); p.tools.up(); await settle(); p.tools.close(); assert.equal(p.tools.note, '');
  const q = setUp(); await q.ask(visit({ view: { ...visit().view, home } })); q.tools.close(); assert.match(q.tools.note, /Last Time: plants: now/);
  await p.pass(30); assert.deepEqual(p.sent('app-due'), [{ id: 'r' }], 'the computer says whether it still holds');
});
test('a reminder that comes due waits until the visit is over', async () => {
  const p = setUp();
  await p.ask(visit({ view: { ...visit().view, reminders: [{ id: 'r', at: 1e6 + 1000 }] } }));
  await p.pass(3); assert.match(p.shown, /Plants: now/); await p.pass(3); assert.match(p.shown, /water them/);
  p.t += 1000; p.tools.tap(); assert.equal(p.tools.open, '');
});
test('a timer rings: the visit ends, nothing is undone, and after it comes what was there before the visit', async () => {
  for (const [first, back] of [[null, 'HOME'], [PLANTS, 'open last-time'], [OTHER, 'old habits'], ['answer', 'The answer']]) {
    const p = setUp({ before: (it) => { if (first === 'answer') it.shown = 'The answer'; return first === 'answer'; } });
    p.tools.take({ ...TIMER, seconds: 20 }); p.tools.away(); p.tools.close(); if (p.tools.open) p.tools.close(); await p.pass(16);
    if (first?.id) await p.openApp(first);
    await p.ask(visit()); for (let i = 0; i < 6 && !p.tools.rings; i++) await p.pass(1);
    assert.equal(p.tools.rings, true); p.t += 2000; p.tools.close(); await settle(); if (p.tools.open === 'timer') { p.tools.close(); await settle(); }
    assert.equal(p.shown, back); assert.deepEqual(p.sent('app-undo'), []); assert.deepEqual(p.sent('app-close'), []);
  }
});
test('a new question ends the visit, and goes back to what was there before it', async () => {
  const p = setUp(); await p.openApp(PLANTS); await p.ask(visit()); p.tools.away(); await settle(); assert.equal(p.tools.waiting, true);
  assert.equal(p.tools.goBack(), true); await settle(); assert.equal(p.shown, 'open last-time');
  const q = setUp(); await q.ask(LIST); await q.ask(visit()); q.tools.away(); assert.equal(q.tools.goBack(), true); assert.equal(q.tools.open, 'list');
  const r = setUp(); await r.ask(visit()); r.tools.away(); r.shown = 'Thinking...'; assert.equal(r.tools.waiting, false); await r.pass(6); assert.equal(r.shown, 'Thinking...');
  // two sentences in a row
  const s = setUp(); await s.openApp(PLANTS); await s.ask(visit()); await s.ask(visit({ ticket: 'U' })); await s.pass(4); assert.equal(s.shown, 'open last-time'); assert.deepEqual(s.sent('app-close'), []);
});
test('"forget everything": the visit goes, and an answer that comes later brings nothing back', async () => {
  const p = setUp({ answers: { 'app-undo': () => ({ ok: true, view: { ...BACK.view, home: { app: 'last-time', name: 'Last Time', text: 'old', lang: 'en', until: 9e9 }, reminders: [{ id: 'x', at: 1e6 }] } }) } }), go = p.hold('app-undo');
  await p.ask(visit()); await p.pass(1); p.tools.up(); await settle(); p.tools.away(); p.tools.take({ kind: 'touch', do: 'forget', lang: 'en', lines: ['All gone.'] }); go(); await p.pass(3);
  assert.equal(p.tools.note, ''); assert.deepEqual(p.sent('app-due'), []); assert.doesNotMatch(p.shown, /Plants/); assert.equal(p.tools.waiting, false);
});

// ---- the line on the first screen ------------------------------------------------------------------------------------------
const DOOR = { app: 'door-run', name: 'Door Run', text: 'Leave at 20:05', lang: 'en', until: 9e12 }, CLIMB = { app: 'last-time', name: 'Last Time', text: '30 essays', lang: 'en', until: 9e12 };
const lined = (home) => visit({ view: { ...seen('Plants: now', 'Tap: open'), home, reminders: [] } });
test('an app takes its line back: the newest line that still holds is there again, asked for once', async () => {
  const p = setUp(); let asked = 0, home = DOOR; p.there = () => { asked++; return { reminders: [], home }; };
  await p.pass(1); assert.equal(p.tools.note, 'Door Run: Leave at 20:05');
  home = CLIMB; await p.ask(lined(CLIMB)); await p.pass(5); assert.equal(p.tools.note, 'Last Time: 30 essays'); assert.equal(asked, 1);
  home = DOOR; await p.ask(lined(null)); await p.pass(5); assert.equal(p.tools.note, 'Door Run: Leave at 20:05'); assert.equal(asked, 2, 'one more question to the computer');
  // no other line: it stays empty, also after "forget everything"
  home = CLIMB; await p.ask(lined(CLIMB)); home = null; await p.ask(lined(null)); await p.pass(65); assert.equal(p.tools.note, '');
  await p.ask(lined(CLIMB)); home = DOOR; await p.ask(lined(null)); p.tools.take({ kind: 'touch', do: 'forget', lang: 'en', lines: ['All gone.'] }); await p.pass(65); assert.equal(p.tools.note, '', 'what was forgotten does not come back');
});
test('an app takes its line back while the computer is being asked: the older answer does not bring it back', async () => {
  const p = setUp(); let home = CLIMB, hold = null; p.there = () => (hold ? new Promise((r) => { const was = home; hold.push(() => r({ reminders: [], home: was })); }) : { reminders: [], home });
  await p.pass(1); assert.equal(p.tools.note, 'Last Time: 30 essays'); hold = []; await p.pass(60); assert.equal(hold.length, 1, 'the question of each minute is on its way');
  const older = hold; hold = null; home = null; await p.ask(lined(null)); older[0](); await p.pass(70); assert.equal(p.tools.note, '');
});

// ---- "Which one?" ------------------------------------------------------------------------------------------------------------
const WHICH = { kind: 'app', do: 'list', lang: 'en', note: 'Which one?', apps: [{ ...OTHER, about: 'x', ticket: 'A' }, { ...PLANTS, about: 'y', ticket: 'B' }] };
test('two apps fit: a tap has it done there, once; then the visit, and what was before', async () => {
  const p = setUp({ answers: { 'app-said': () => ({ tool: visit() }) } }), go = p.hold('app-said');
  await p.openApp(PLANTS); await p.ask(WHICH); p.tools.tap(); await settle(); assert.deepEqual(p.posts, [], 'too early a tap');
  await p.pass(1); p.tools.down(); p.tools.tap(); p.tools.tap(); p.tools.up(); await settle();
  assert.deepEqual(p.posts, [['app-said', { ticket: 'B', lang: 'en' }]]); assert.match(p.shown, /> Last Time[^]*One moment\.\.\.$/);
  go(); await settle(); assert.match(p.shown, /Plants: now/); await p.pass(4); assert.equal(p.shown, 'open last-time'); assert.deepEqual(p.sent('app-close'), []);
  const q = setUp(); await q.ask(WHICH); assert.match(q.shown, /Tap: choose {3}Swipe: move/);
});
test('two apps fit: too late is told; closed meanwhile it is shown all the same, as it is done', async () => {
  const p = setUp({ answers: { 'app-said': () => ({ reply: 'That took too long. Say it again.' }) } });
  await p.openApp(OTHER); await p.ask(WHICH); await p.pass(1); p.tools.tap(); await settle(); assert.match(p.shown, /too long/); assert.equal(p.tools.open, '');
  p.tools.close(); assert.equal(p.shown, 'old habits');
  const q = setUp({ answers: { 'app-said': () => ({ tool: visit() }) } }), go = q.hold('app-said');
  await q.ask(WHICH); await q.pass(1); q.tools.tap(); await settle(); q.tools.close(); assert.equal(q.shown, 'HOME'); go(); await settle(); assert.match(q.shown, /Plants: now/);
  await q.pass(4); assert.equal(q.shown, 'HOME');
  const r = setUp(); await r.ask(WHICH); r.tools.close(); assert.equal(r.shown, 'HOME'); assert.deepEqual(r.posts, []);
});
test('a list without tickets opens the app, as ever', async () => {
  const p = setUp(); await p.ask({ ...WHICH, apps: [OTHER, PLANTS].map((a) => ({ ...a, about: 'x' })) }); p.tools.tap(); await settle(); assert.equal(p.shown, 'open habits');
});

// ---- which app a question is about ------------------------------------------------------------------------------------------------
test('a question over an open app is about that app; over a closed one, or a visit, it is about none', async () => {
  const p = setUp(); await p.openApp(OTHER); p.tools.away(); assert.deepEqual(p.tools.about, { kind: 'app', app: 'habits', id: 'habits', name: 'My Habits' });
  p.tools.goBack(); p.tools.close(); p.tools.away(); assert.equal(p.tools.about, null);
  for (const first of [null, OTHER, PLANTS, LIST]) {
    const q = setUp(); if (first?.id) await q.openApp(first); else if (first) await q.ask(first);
    await q.ask(visit()); q.tools.away(); assert.equal(q.tools.about?.kind === 'app', false, JSON.stringify(first));
  }
});
test('on the real page: that goes to the computer with the question', async () => {
  await runPage({ tool: { kind: 'app', do: 'run', app: OTHER, view: { id: 's', n: 1, lines: ['open habits'], reminders: [] } }, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    const sent = [], was = globalThis.fetch;
    globalThis.fetch = (route, init) => { if (String(route).startsWith('ask')) sent.push(JSON.parse(Buffer.from(init.headers['X-Tools'], 'base64').toString()).about); return was(route, init); };
    await askText('open my habits'); await page.until('the app', () => /open habits/.test(page.last())); await askText('make it larger');
    if (sent[0] !== null || sent[1]?.app !== 'habits' || sent[1].id !== 'habits' || sent[1].kind !== 'app') throw new Error(JSON.stringify(sent));
  } });
});

// ---- the words version, and the real page ----------------------------------------------------------------------------------------
test('without a picture: the lines, in traditional characters too', async () => {
  const p = setUp({ answers: { 'app-undo': () => ({ ok: true, view: { lines: ['上一次', '', '已撤回'] } }) } }), go = p.hold('app-undo');
  await p.ask(visit({ lang: 'zh-Hant', view: { lines: ['花：剛剛', '', '輕點：打開   上滑：撤回'] } })); assert.equal(p.shown, '花：剛剛\n\n輕點：打開   上滑：撤回'); assert.equal(p.picture, null);
  await p.pass(1); p.tools.up(); await settle(); assert.equal(p.shown, '花：剛剛\n\n請稍等……'); go(); await settle(); assert.equal(p.shown, '上一次\n\n已撤回');
});
const NEW = menuFor('en', false, '').menuItems.find((m) => m.itemName === 'New conversation').itemID;
const ANSWER = [[{ done: true, reply: 'Paris, of course.', heard: 'x', lang: 'en', turn: '1' }, 0]];
const page = (then, more = {}) => runPage({
  asks: [ANSWER, [[{ done: true, reply: 'Plants: now', heard: 'y', lang: 'en', tool: { ...visit(), view: { lines: ['Plants: now', '', 'Tap: open   Up: undo'] } } }, 0]], [[{ done: true, reply: 'A bag of air.', heard: 'z', lang: 'en', turn: '3' }, 1500]]], do: { 'app-undo': BACK },
  steps: `async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('capital of France'); await page.until('the answer', () => /Paris/.test(page.last()));
    await askText('I just watered the plants'); await page.until('the visit', () => /Plants: now/.test(page.last())); await page.wait(100);
    await (${then})(page);
  }`, ...more,
});
test('on the real page: the answer it was asked over is back, and nothing more goes to the computer', async () => {
  const r = await page(async (p) => { p.swipeDown(); await p.until('the answer again', () => /Paris/.test(p.last())); });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 2);
});
test('on the real page: a forgotten answer does not come back, nor one while a newer question is running', async () => {
  await page(`async (p) => { p.menu(${NEW}); await p.until('forgotten', () => p.sent('reset') === 1); await p.wait(100); p.swipeDown(); await p.wait(300); if (/Paris/.test(p.last())) throw new Error(p.last()); }`);
  await page(async (p) => {
    const from = p.drawn().length, asking = askText('what is a balloon'); p.swipeDown(); await asking; await p.until('the newer answer', () => /bag of air/.test(p.last()));
    if (p.drawn().slice(from).some((t) => /Paris/.test(t))) throw new Error(JSON.stringify(p.drawn()));
  });
});

test('"forget everything" does not call an open app gone: it is still under Apps', async () => {
  const p = setUp(); await p.openApp(OTHER);
  p.tools.take({ kind: 'touch', do: 'hold', lines: ['Saved.', 'Remembered.'], more: [], lang: 'en' }); await settle(); assert.match(p.shown, /Kept for you: the app/);
  p.tools.take({ kind: 'touch', do: 'forget', lines: ['There were no questions to forget.'], lang: 'en' }); await settle();
  assert.doesNotMatch(p.shown, /Also gone/);
});
