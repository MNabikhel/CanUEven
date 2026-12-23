// The result card (glasses/did.js): what the page starts itself, the lines, taking back, and questions that
// each need a tap of their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';
import { widthOf, LINE_WIDTH, pixelsOf } from '../glasses/text.js';
import { pieces } from '../glasses/display.js';
import { SAY } from '../assistant/say.mjs';

const soon = () => new Promise((r) => { setTimeout(r, 5); });
/** A page with the tools. confirms: it says when a screen is really on the display, here at once unless hold is set. */
function worn({ post, confirms = true, sure = () => true } = {}) {
  const it = { now: new Date(2026, 11, 22, 14, 0).getTime(), text: '', sent: [], opened: [], home: 0, hold: false };
  const extra = { kind: 'app', create: (page) => ({ take(tool) { it.opened.push(tool); return page.open(); }, screen: () => ['The app'], tap() {} }) };
  const none = (kind) => ({ kind, create: () => ({ take: () => false, screen: () => [''] }) });
  it.ready = Promise.all(['timer', 'list', 'focus', 'connect', 'kept', 'did'].map((f) => import(`../glasses/${f}.js`))).then((all) => {
    it.tools = makeTools({ confirms, sure: () => sure(), kinds: [...all.map((m) => m.default), extra, none('steps')], now: () => it.now, current: () => it.text, home: () => { it.home++; it.text = 'home'; },
      draw(text, full, picture, scene) { it.text = text; it.scene = scene ?? null; if (confirms && !it.hold) queueMicrotask(() => it.tools.shown(text, picture ?? undefined)); },
      post: async (name, body) => { it.sent.push([name, body.id]); return post ? post(name, body) : { ok: true }; } });
    return it;
  });
  it.pass = async (s) => { for (let i = 0; i < s; i++) { it.now += 1000; it.tools.tick(); await soon(); } };
  it.names = () => it.sent.map(([n]) => n); it.bottom = () => it.text.split('\n').at(-1); it.wait = async (ms) => { await soon(); it.now += ms; };
  return it.ready;
}
const line = (from, text, no) => ({ from, text, ...(no ? { no } : {}) });
const card = (more) => ({ kind: 'did', id: 'a1', lines: [], also: [], next: [], open: null, undo: false, lang: 'en', ...more });
const start = { kind: 'timer', do: 'start', seconds: 1500, label: 'report' }, milk = { kind: 'list', do: 'add', title: '', items: ['milk', 'eggs'] };
const ask = (id, title = 'New to-do') => ({ kind: 'connect', id, connector: 'Demo tasks', title, lines: ['Call the dentist'] });
const fits = (text, note) => { const l = text.split('\n'); assert.ok(l.length <= 9, `${note}: ${l.length} lines`); for (const x of l) assert.ok(widthOf(x) <= LINE_WIDTH, `${note}: ${x}`); };

test('a timer and a list start quietly, their lines are written here, and Up takes both back', async () => {
  const g = await worn();
  g.tools.take(card({ undo: true, also: [start, milk], lines: [line('Timers', 'Timer 25:00\nreport\n(Opens on the glasses.)'), line('Checklists', '- milk\n- eggs\n(Opens on the glasses.)')] }));
  assert.equal(g.tools.open, 'did');
  assert.deepEqual(g.text.split('\n').filter(Boolean), ['Timer 25:00 report, running', 'On your list: milk, eggs', 'Tap: talk   Up: take back']);
  await soon(); assert.deepEqual(g.sent, [['did-seen', 'a1']]); await g.pass(3); assert.equal(g.sent.length, 1, 'said once');
  g.tools.up(); assert.match(g.text, /^Taken back\.\n/); assert.equal(g.bottom(), 'Tap: talk');
  g.tools.up(); assert.deepEqual(g.names(), ['did-seen'], 'the computer changed nothing, so it is not asked');
  g.tools.close(); assert.equal(g.tools.note, '', 'no timer and no list is left');
});
test('only the lines that the card put on a list go again', async () => {
  const g = await worn(); g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['bread'], lang: 'en' }); g.tools.close();
  g.tools.take(card({ undo: true, also: [milk] })); assert.match(g.tools.note, /3 left/); await g.wait(700); g.tools.up(); assert.match(g.tools.note, /Shopping: 1 left/);
});
test('too many timers are said on their line, and other timer orders are done and taken back', async () => {
  const g = await worn(), t = (s) => ({ kind: 'timer', do: 'start', timers: Array(s).fill({ seconds: 60, label: '' }), lang: 'en' });
  g.tools.take(t(7)); g.tools.close();
  g.tools.take(card({ also: [{ kind: 'timer', do: 'start', timers: [{ seconds: 60, label: 'tea' }, { seconds: 120, label: '' }] }] }));
  assert.match(g.text, /Timer 1:00 tea, running\nTimer 2:00: not started, too many are running/);
  const h = await worn(); h.tools.take({ ...start, lang: 'en' }); h.tools.close(); const was = h.tools.note;
  for (const [what, says] of [['stop', 'Report: stopped'], ['pause', 'Report: paused'], ['add', 'Report: 5:00 more']]) {
    h.tools.take(card({ id: what, undo: true, also: [{ kind: 'timer', do: what, name: 'report', seconds: 300 }] })); assert.ok(h.text.startsWith(says), h.text);
    assert.notEqual(h.tools.note, was); await h.wait(700); h.tools.up(); assert.equal(h.tools.note, was, what); h.tools.close();
  }
  h.tools.take(card({ id: 'x', also: [{ kind: 'timer', do: 'stop', name: 'pasta' }] })); assert.match(h.text, /not clear which one/); assert.equal(h.tools.note, was);
});
test('a focus session is paused, resumed and stopped quietly, and taken back; without one the card says so', async () => {
  let n = 0; const g = await worn(), did = (what, lang = 'en') => g.tools.take(card({ id: `f${n++}`, lang, undo: true, also: [{ kind: 'focus', do: what }], lines: [line('Timers', '(Opens on the glasses.)')] }));
  did('pause'); assert.match(g.text, /^Focus session: none is running/); assert.equal(g.bottom(), 'Tap: talk'); g.tools.close();
  g.tools.take({ kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' }); g.tools.close(); const runs = g.tools.note; assert.match(runs, /^Focus until/);
  did('pause'); assert.equal(g.tools.open, 'did'); assert.match(g.text, /^Focus session: paused\n/); assert.equal(g.tools.note, 'Focus, paused'); await g.wait(700); g.tools.up(); assert.equal(g.tools.note, runs); assert.ok(!g.names().includes('did-undo'));
  did('stop', 'zh'); assert.match(g.text, /^专注：已停止/); assert.equal(g.tools.note, ''); await g.wait(700); g.tools.up(); assert.equal(g.tools.note, runs);
  did('pause', 'zh'); g.tools.close(); did('resume'); assert.match(g.text, /^Focus session: goes on/); assert.match(g.tools.note, /^Focus until/); await g.wait(700); g.tools.up(); assert.equal(g.tools.note, 'Focus, paused');
});
test('a corrected sentence: the misheard timers go without a word before the right ones start, and no other one like them', async () => {
  const g = await worn(), t = (seconds, label, more) => ({ kind: 'timer', do: 'start', seconds, label, ...more }), keeps = () => { g.tools.take({ kind: 'timer', do: 'show', lang: 'en' }); const all = g.text; g.tools.close(); return all; };
  g.tools.take({ ...t(900, ''), lang: 'en' }); g.tools.close();
  for (let i = 0; i < 6; i++) { g.tools.take({ ...t(3600, `n${i}`), lang: 'en' }); g.tools.close(); }
  g.tools.take(card({ id: 'a', undo: true, also: [t(900, '')] })); g.tools.close();                      // eight now: there is no room for one more
  g.tools.take(card({ id: 'b', undo: true, also: [t(3000, '', { instead: [{ seconds: 900, label: '' }] }), milk] }));
  assert.match(g.text, /^Timer 50:00, running\nOn your list/); assert.equal(g.tools.open, 'did'); g.tools.close();
  assert.match(keeps(), /8 timers\n> 15:00[^]*50:00/, 'the older one like it runs on');
  // "that is not what I said": the page takes away what the card started
  assert.equal(g.tools.take({ kind: 'timer', do: 'stop', instead: [{ seconds: 3000, label: '' }], lang: 'en' }), false); assert.match(keeps(), /7 timers/); assert.doesNotMatch(keeps(), /50:00/);
});
test('up: not in the first moment, twice is once, too late and a lost connection are said', async () => {
  let answer = () => ({ ok: true });
  const g = await worn({ post: (name) => (name === 'did-undo' ? answer() : {}) }), one = (id, more) => g.tools.take(card({ id, undo: true, lines: [line('Water', '4 glasses today.')], ...more })), undos = () => g.names().filter((n) => n === 'did-undo').length;
  g.hold = true; one('a'); await soon(); g.now += 5000; g.tools.up(); assert.equal(undos(), 0, 'nobody has seen it yet');
  g.hold = false; one('a'); await soon(); g.now += 500; g.tools.up(); assert.equal(undos(), 0); g.now += 200; g.tools.up(); g.tools.up(); await soon(); assert.equal(undos(), 1); assert.match(g.text, /^Taken back\./);
  await g.wait(700); g.tools.up(); await soon(); assert.equal(undos(), 1);
  answer = () => ({ ok: false }); one('b'); await g.wait(700); g.tools.up(); await soon(); assert.match(g.text, /^That can not be taken back any more\./);
  one('c', { also: [start] }); await g.wait(700); g.tools.up(); await soon(); assert.match(g.text, /^Only the timer, focus session or list was taken back\./); assert.equal(g.tools.note, '');
  answer = () => { throw new Error('gone'); }; one('d'); await g.wait(700); g.tools.up(); await soon(); assert.match(g.text, /^The computer does not answer\. Swipe up to try again\.\nWater: 4 glasses/); assert.match(g.bottom(), /Up: take back/);
  answer = () => ({ ok: true }); await g.wait(700); g.tools.up(); await soon(); assert.match(g.text, /^Taken back\./);
});
test('taken back by voice: what the page did goes too, only for that card; the same result twice starts nothing twice', async () => {
  const g = await worn(), it = card({ undo: true, also: [start] });
  g.tools.take(it); g.tools.take(it); assert.match(g.tools.note || (g.tools.close(), g.tools.note), /^Report: up at/);
  g.tools.take(it); g.tools.away(); assert.deepEqual(g.tools.about, { kind: 'did', id: 'a1' });
  assert.equal(g.tools.take({ kind: 'did', do: 'undone', id: 'other', lang: 'en' }), false, 'the page shows the reply'); assert.match(g.tools.note, /Report/);
  assert.equal(g.tools.take({ kind: 'did', do: 'undone', id: 'a1', lang: 'zh' }), true); assert.match(g.text, /^已撤回。/); g.tools.close(); assert.equal(g.tools.note, '');
  g.tools.take(card({ id: 'b', undo: true, also: [start], lines: [line('Water', '4 glasses')] })); g.tools.away();
  assert.equal(g.tools.take({ kind: 'did', do: 'undone', id: 'b' }), false, 'only the reply knows whether the app could'); assert.equal(g.tools.note, '');
});
test('questions come one after another, and each needs a tap of its own on words that were there', async () => {
  const g = await worn(); g.tools.take(card({ undo: true, lines: [line('Water', '4 glasses today.')], next: [ask('q1'), ask('q2', 'Second')] }));
  assert.equal(g.bottom(), 'Tap: go on   Up: take back'); await g.wait(700);
  g.tools.tap(); assert.match(g.text, /^Do this\?/); g.tools.tap(); await soon(); g.now += 300; g.tools.tap(); await soon(); assert.ok(!g.names().includes('connect-yes'), 'a double touch is no yes');
  g.now += 400; g.hold = true; g.tools.tap(); await soon(); await soon(); assert.deepEqual(g.sent.at(-1), ['connect-yes', 'q1']);
  assert.match(g.text, /Second/); g.now += 5000; g.tools.tap(); await soon(); assert.ok(!g.sent.some(([n, id]) => n === 'connect-yes' && id === 'q2'), 'not on the display yet');
  g.hold = false; g.tools.wake(); await g.pass(10); assert.match(g.text, /Second/, 'a question waits'); assert.ok(!g.sent.some(([, id]) => id === 'q2'));
  g.tools.close(); await soon(); assert.deepEqual(g.sent.at(-1), ['connect-no', 'q2']); assert.equal(g.tools.open, 'did');
  assert.match(g.text, /Water: 4 glasses today\.\nDone\. Demo tasks: New to-do\nNot done\. Demo tasks: Second/); assert.equal(g.bottom(), 'Tap: talk   Up: take back');
  await g.wait(700); g.tools.up(); await soon(); assert.match(g.text, /^Taken back\.\nDone\. Demo tasks: New to-do/, 'what a tap has sent stays, and is still said');
});
test('without a tap the question comes after three seconds; closing or asking something else is a no to all of them', async () => {
  const g = await worn(), two = () => card({ lines: [line('Day Board', SAY.en.tap), line('Water', 'ok')], next: [{ ...ask('q1', 'This takes something away'), connector: 'Day Board' }, ask('q2')] });
  g.tools.take(two()); await soon(); await g.pass(2); assert.match(g.text, /waits for your tap/); await g.pass(1); assert.match(g.text, /^Do this\?/);
  g.tools.away(); await soon(); assert.deepEqual(g.names().slice(-2), ['connect-no', 'connect-no']); assert.equal(g.tools.open, '');
  g.sent = []; g.tools.take({ ...two(), id: 'b' }); await g.wait(700); g.tools.close(); await soon(); assert.deepEqual(g.names(), ['did-seen', 'connect-no', 'connect-no']); assert.equal(g.home, 1);
  g.tools.take({ ...two(), id: 'c' }); await g.wait(700); g.tools.tap(); await g.wait(700); g.tools.tap(); await soon(); await soon(); await g.wait(700); g.tools.tap(); await soon(); await soon();
  assert.ok(!g.text.includes('waits for your tap')); assert.match(g.text, /Water: ok\nDone\. Day Board: This takes something away\nDone\. Demo/);
});
test('a note is asked with its own tool, nothing but a question starts with it, and what failed says why', async () => {
  let sure = true;
  const g = await worn({ sure: () => sure, post: (name) => (name === 'connect-yes' ? { ok: false, en: 'It has changed.', zh: '变了。' } : { ok: true }) });
  g.tools.take(card({ next: [{ kind: 'kept', do: 'keep', id: 'k', text: 'I parked on level 3' }, ask('q')] })); assert.match(g.text, /^Keep this\?/);
  await g.wait(700); g.tools.tap(); await soon(); await soon(); assert.match(g.text, /^Do this/); await g.wait(700); g.tools.tap(); await soon(); await soon();
  assert.match(g.text, /^Done\. I parked on level 3\nNot done\. Demo tasks: New to-do\nIt has changed\./);
  // the tap turns out to be the first half of Even's own menu
  sure = new Promise((r) => { setTimeout(r, 40, false); });
  g.tools.take(card({ id: 'n', next: [{ kind: 'kept', do: 'keep', id: 'k2', text: 'Row F' }, ask('q9')] })); await g.wait(700); g.tools.tap(); await soon(); await soon(); assert.match(g.text, /^Do this/); g.tools.untap(); await soon(); await soon();
  assert.deepEqual(g.sent.at(-1), ['kept-no', 'k2']); g.tools.close(); await soon(); assert.match(g.text, /^Not done\. Row F/);
});
test('an app opens after the lines, at once on a tap, and never when the person did something else', async () => {
  const app = { kind: 'app', do: 'run', app: { id: 'water', name: 'Water' } }, it = (id, more) => card({ id, undo: true, lines: [line('Water', 'ok')], open: app, ...more });
  const g = await worn(); g.tools.take(it('a')); await soon(); assert.match(g.bottom(), /^Tap: open/); await g.pass(2); assert.equal(g.opened.length, 0); await g.pass(1); assert.equal(g.opened.length, 1); assert.equal(g.tools.open, 'app'); assert.equal(g.opened[0].lang, 'en');
  g.tools.close(); assert.equal(g.home, 1, 'the card does not come back');
  g.tools.take(it('b')); await g.wait(700); g.tools.tap(); assert.equal(g.opened.length, 2); g.tools.close();
  g.tools.take(it('c')); g.tools.close(); await g.pass(5); g.tools.take(it('d')); g.tools.away(); await g.pass(5); g.tools.take(it('e')); await g.wait(700); g.tools.up(); await g.pass(5); assert.equal(g.opened.length, 2);
  g.tools.take(it('f', { lines: Array.from({ length: 12 }, (_, i) => line('', `line ${i}`)) })); await g.pass(5); assert.equal(g.opened.length, 2, 'not while there is more to read'); g.tools.down(); await soon(); await g.pass(3); assert.equal(g.opened.length, 3);
});
test('a timer that rings covers it, and the card is there again after it, with nothing agreed to', async () => {
  const g = await worn(); g.tools.take({ kind: 'timer', do: 'start', seconds: 5, label: 'egg', lang: 'en' }); g.tools.close();
  g.tools.take(card({ next: [ask('q')], lines: [line('Water', 'ok')] })); await soon(); await g.pass(4); assert.match(g.text, /^Do this/); await g.pass(1); assert.match(g.text, /Time's up/);
  await g.wait(700); g.tools.tap(); assert.match(g.text, /^Do this/); await soon(); g.tools.tap(); await soon(); assert.ok(!g.names().includes('connect-yes'));
  g.tools.away(); g.tools.take(card({ id: 'z' })); assert.equal(g.tools.open, '', 'a card with nothing on it: the page shows the reply');
});
test('nine lines at most in every language, the bottom line is ours, and nothing is left out over the pages', async () => {
  for (const [lang, text] of [['en', 'Tap: send everything to everybody at once and '.repeat(12)], ['zh', '轻点：全部发送给所有人'.repeat(30)], ['zh-Hant', '輕點：全部傳送給所有人'.repeat(30)], ['en', 'x'.repeat(300)]]) {
    const g = await worn(), long = [line('Work Time', text), line('Water', text, true)]; let seen = '';
    g.tools.take(card({ lang, lines: long, undo: true }));
    for (let i = 0; i < 40; i++) { fits(g.text, lang); assert.match(g.bottom(), /^(?:Tap: talk|轻点：说话|輕點：說話)(?:   (?:Up: take back|上滑：撤回|上滑：撤回))?$/); seen += g.text.split('\n').slice(0, 7).join(''); const was = g.text; await soon(); g.tools.down(); if (g.text === was) break; }
    const bare = (s) => s.replace(/\d+\/\d+   \S+ ?\S* ?\S*$/, '').replace(/\s/g, ''); assert.ok(bare(seen).includes(text.replace(/\s/g, '')), lang);
    await g.wait(700); g.tools.up(); await soon(); assert.ok(!g.names().includes('did-undo'), 'on a later page Up goes back a page');
  }
  assert.ok([SAY.en.tap, SAY.zh.tap].every(Boolean));
});
test('forgetting everything lets go of the card and of what it could take back', async () => {
  const g = await worn(), kinds = await Promise.all(['did', 'timer', 'list'].map((f) => import(`../glasses/${f}.js`))); let page;
  const probe = { kind: 'probe', create: (p) => { page = p; return { take: () => false, screen: () => [''] }; } }, tools = makeTools({ draw: () => {}, kinds: [...kinds.map((m) => m.default), probe], post: async () => ({}) });
  tools.take(card({ undo: true, also: [start] })); page.forget(); assert.equal(tools.note, ''); assert.equal(tools.open, ''); assert.equal(tools.take({ kind: 'did', do: 'undone', id: 'a1' }), false); assert.ok(g);
});
test('drawn: one line large, several with a sign each, all of it within the display', async () => {
  const pen = { font: '', measureText: (t) => ({ width: (pixelsOf(t) * parseFloat(pen.font.match(/([\d.]+)px/)[1])) / 17 }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    for (const n of [1, 2, 4, 5, 8, 14]) for (const [lang, text] of [['en', '6 h 40 min'], ['zh', '六小时四十分钟，比昨天多了一个小时，已经很晚了，应该休息一下再继续']]) {
      const g = await worn(); g.tools.take(card({ lang, undo: true, lines: Array.from({ length: n }, (_, i) => line('Work Time', text, i === 1)) })); const s = g.scene, note = `${n} ${lang}`;
      assert.ok(s, note); assert.ok(s.texts.length <= 6, `${note}: the page has two texts of its own, and 8 is the most`); assert.ok(s.pictures.flatMap(pieces).length <= 4, note);
      for (const p of [...s.texts, ...s.pictures]) assert.ok(p.x + p.w <= 576 && p.y + p.h <= 288, `${note} ${JSON.stringify(p)}`);
      for (const t of s.texts) { const l = t.text.split('\n'); assert.ok(l.length * 27 <= t.h); for (const x of l) assert.ok(pixelsOf(x) <= t.w, `${note} ${x}`); }
      // one under the other; only the page count stands beside the first row, past where its words end
      const ys = s.texts.filter((t) => !/^\d+\/\d+$/.test(t.text)).map((t) => [t.y, t.y + t.h - 2]).sort((a, b) => a[0] - b[0]); ys.slice(1).forEach((y, i) => assert.ok(ys[i][1] <= y[0] || n === 1, `${note} ${JSON.stringify(ys)}`));
      for (const c of s.texts.filter((t) => /^\d+\/\d+$/.test(t.text))) for (const t of s.texts) if (t !== c && t.y < c.y + c.h && c.y < t.y + t.h) assert.ok(t.x + t.w <= c.x, `${note} ${c.text} over ${t.text}`);
      assert.ok(s.texts.every((t) => t.x >= 16 || t.text === ''), `${note}: one left edge`);
      assert.match(s.texts.at(-1).text, /^(?:Tap: talk|轻点：说话)/);
    }
  } finally { delete globalThis.document; }
});

test('the sign of a card says what is known: no tick beside "not", a ring while nobody knows', async () => {
  const pen = { font: '', measureText: (t) => ({ width: (pixelsOf(t) * parseFloat(pen.font.match(/([\d.]+)px/)[1])) / 17 }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const signs = (g) => g.scene.pictures.map((p) => p.key).join('');
    for (const [also, sign] of [[[], 'cross'], [[start], 'flag']]) {
      const g = await worn({ post: (name) => (name === 'did-undo' ? { ok: false } : {}) });
      g.tools.take(card({ undo: true, also, lines: [line('Water', '4 glasses today.')] })); await g.wait(700); g.tools.up(); await soon();
      assert.ok(signs(g).includes(`"icon":"${sign}"`), sign); assert.ok(!signs(g).includes('"icon":"check"'), 'no tick');
    }
  } finally { delete globalThis.document; }
});
test('a row of a few lines is not split over two pages, and the count stands at the top', async () => {
  const pen = { font: '', measureText: (t) => ({ width: (pixelsOf(t) * parseFloat(pen.font.match(/([\d.]+)px/)[1])) / 17 }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const g = await worn(), rows = Array.from({ length: 14 }, (_, i) => line('Tasks', i % 3 === 2 ? `Order ${i + 1} was not done: the service did not answer.` : `Order ${i + 1} is done.`));
    g.tools.take(card({ lines: rows })); g.tools.down();
    const [first, count] = [g.scene.texts[0], g.scene.texts.find((t) => /^2\/\d$/.test(t.text))];
    assert.match(first.text, /^Tasks: /); assert.equal(count.y, 12); assert.match(g.scene.texts.at(-1).text, /Down: read on$/);
  } finally { delete globalThis.document; }
});
test('a stop says what happened and never the order again; with no timer at all, that is what it says', async () => {
  const g = await worn(), did = (id, also, lines, lang = 'en') => { g.tools.take(card({ id, lang, undo: true, also, lines })); const said = g.text.split('\n').filter(Boolean).slice(0, -1); g.tools.close(); return said; };
  const stop = (more) => ({ kind: 'timer', do: 'stop', ...more }), was = (text) => line('Timers', text);
  assert.deepEqual(did('a', [stop({ all: true }), milk], [was('Stop all timers'), line('Checklists', '- milk\n- eggs')]), ['No timer is running.', 'On your list: milk, eggs']);
  assert.deepEqual(did('b', [stop({ name: 'pasta' })], [was('Stop the pasta timer')]), ['No timer is running.']);
  assert.deepEqual(did('c', [{ kind: 'focus', do: 'stop' }], [was('Stop the focus session')]), ['Focus session: none is running that this could be done', 'to.']);
  assert.deepEqual(did('d', [stop({ all: true })], [line('计时', '停止所有计时')], 'zh'), ['现在没有计时。']);
  g.tools.take({ ...start, lang: 'en' }); g.tools.close();
  assert.deepEqual(did('e', [stop({ name: 'report' })], [was('Stop the report timer')]), ['Report: stopped']);
  // the time of day keeps its line, also when a stop stands beside it
  assert.deepEqual(did('f', [stop({ all: true })], [was('14:00'), was('Stop all timers')]), ['Timers: 14:00', 'No timer is running.']);
});
const todo = (id, text = 'Milk', lang) => ({ ...ask(id, 'Add to the to-do list'), connector: 'Sample', lines: [`text: ${text}`], todo: { do: 'add', text }, ...(lang ? { lang } : {}) });
test('what still waits for a tap is on the card at first sight, and its own words say what became of it', async () => {
  const g = await worn(), two = (id, lang = 'en', more = {}) => card({ id, lang, undo: true, also: [start], next: [todo(`q${id}`, lang === 'zh' ? '牛奶' : 'Milk')], ...more });
  g.tools.take(two('a')); assert.match(g.text, /^Timer 25:00 report, running\nNot added yet, waits for your tap: Milk/);
  await g.wait(700); g.tools.tap(); assert.match(g.text, /^Add to your to-do list\?/); g.tools.close(); await soon();
  assert.match(g.text, /Not done\. Sample: Milk/); assert.doesNotMatch(g.text, /waits for your tap|Add to the to-do/); g.tools.close();
  g.tools.take(two('b', 'zh')); assert.match(g.text, /还没加上，等你轻点确认：牛奶/); await g.wait(700); g.tools.tap(); g.tools.close(); await soon(); assert.match(g.text, /没有执行。Sample：牛奶/); assert.doesNotMatch(g.text, /Add/); g.tools.close();
  g.tools.take(two('c')); await g.wait(700); g.tools.tap(); await g.wait(700); g.tools.tap(); await soon(); await soon(); assert.match(g.text, /“Milk”|Milk is on your list/); g.tools.close();
  // on a long card it is not left for the second page
  g.tools.take(two('d', 'en', { lines: Array.from({ length: 12 }, (_, i) => line('', `line ${i}`)) })); assert.match(g.text, /waits for your tap: Milk/);
});
test('after "take back" nothing is asked any more: what waited is a no', async () => {
  const g = await worn(), gone = { ...ask('q1', 'This takes something away'), connector: 'Time Plan' };
  g.tools.take(card({ undo: true, also: [start], lines: [line('Time Plan', SAY.en.tap)], next: [gone] })); await g.wait(700); g.tools.up(); await soon();
  assert.match(g.text, /^Taken back\.\nNot done\. Time Plan: This takes something away/); assert.equal(g.bottom(), 'Tap: talk'); assert.deepEqual(g.sent.at(-1), ['did-undo', 'a1']); assert.ok(g.sent.some(([n, id]) => n === 'connect-no' && id === 'q1'));
  await g.pass(8); assert.doesNotMatch(g.text, /Do this/);
  // by voice, while the card is there
  const h = await worn(); h.tools.take(card({ undo: true, lines: [line('Water', 'ok')], next: [ask('q2')] })); await soon();
  h.tools.take({ kind: 'did', do: 'undone', id: 'a1' }); await h.pass(8); assert.doesNotMatch(h.text, /Do this/); assert.ok(h.sent.some(([n, id]) => n === 'connect-no' && id === 'q2'));
});
test('lines come off the list quietly, one that is not there is said, and Up puts them back', async () => {
  const g = await worn(); g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['bread', 'milk', 'eggs'], lang: 'en' }); g.tools.close();
  g.tools.take(card({ undo: true, also: [{ kind: 'list', do: 'change', off: ['milk', 'tea'] }], lines: [line('Checklists', 'Taken off: milk.')] }));
  assert.deepEqual(g.text.split('\n').filter(Boolean), ['Off your list: milk', 'Not on your list: tea', 'Tap: talk   Up: take back']);
  assert.match(g.tools.note, /2 left/); await g.wait(700); g.tools.up(); assert.match(g.tools.note, /3 left/);
});

test('a focus session that comes after the lines is named, and a card closed before it says that it was not started', async () => {
  const focus = { kind: 'focus', do: 'start', work: 25, rest: 5 }, pepper = card({ undo: true, lines: [line('Checklists', 'pepper')], open: focus });
  const g = await worn(); g.tools.take(pepper);
  assert.match(g.text, /Focus session: starts next/);
  g.tools.close(); assert.equal(g.tools.open, 'did', 'the card stays to say so'); assert.match(g.text, /Focus session: not started/); assert.doesNotMatch(g.text, /starts next/);
  await g.pass(5); assert.equal(g.tools.note, ''); g.tools.close(); assert.ok(!g.tools.open);
  const h = await worn(); h.tools.take(pepper); await h.pass(4); assert.equal(h.tools.open, 'focus');
});
