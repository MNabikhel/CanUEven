// The drawn screens of the list, the steps, the quiz, a talk and Help (glasses/scenes.js, pick.js), without
// painting them: they fit on the display, take no more than the glasses allow, and leave nothing out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listScene, stepScene, questionScene, answerScene, scoreScene, talkScene, ringScene, saidScene, askedScene, askedParts } from '../glasses/scenes.js';
import { pickOne } from '../glasses/pick.js';
import { pieces } from '../glasses/display.js';
import { makeTools } from '../glasses/index.js';
import { parted, pixelsOf, widthOf, wrap, LINE_WIDTH } from '../glasses/text.js';

const LONG = 'a very long line that goes on and on until it has been cut off somewhere, and then a little more of the same', ZH = '很长的一行字一直写下去写到电脑把它截断为止所以这里已经很长很长了还要再长一点点';
function fits(s, note) {
  assert.ok(s.texts.length <= 7, note); assert.ok(s.pictures.flatMap(pieces).length <= 4, `${note}: too many images`);
  for (const p of [...s.texts, ...s.pictures]) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 576 && p.y + p.h <= 288, `${note}: ${JSON.stringify(p)}`);
  for (const t of s.texts) { const lines = t.text.split('\n'); assert.ok(lines.length * 27 <= t.h, note); for (const l of lines) assert.ok(pixelsOf(l) <= t.w, `${note}: "${l}" in ${t.w}`); }
  s.texts.forEach((a, i) => s.texts.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h - 2 <= b.y || b.y + b.h - 2 <= a.y, `${note}: ${JSON.stringify([a, b])}`)));
}
test('every drawn screen fits, with short words and with the longest ones', () => {
  for (const w of ['Milk', LONG, ZH]) {
    const item = (done) => ({ text: w, done }), keys = 'Swipe: move   Tap: tick', note = w.slice(0, 9);
    for (const n of [0, 1, 3]) for (const mark of ['', '(not from Work IQ)']) fits(listScene({ title: w, count: '3/12', before: n ? item(true) : undefined, chosen: item(false), after: Array(n).fill(item(true)), more: 'and 2 more', mark, keys, words: [] }), note);
    for (const foot of [[keys], [w === LONG ? 'Timer: 1:59 left' : keys, 'The AI wrote these steps and can be wrong.', keys]]) { const s = stepScene({ at: 12, of: 20, title: w, step: w, foot, words: [] }); assert.ok(s); fits(s, note); }
    for (const n of [2, 3, 4]) fits(questionScene({ head: 'Question 1/5', ask: w, choices: Array(n).fill(w), at: 1, keys, page: 0, words: [] }), `${note} ${n}`);
    fits(answerScene({ head: 'Question 1/5', ask: w, right: false, said: 'Not quite. It is:', answer: w, yours: `You said: ${w}`, keys, page: 'a', words: [] }), note);
    fits(ringScene({ share: 0.4, big: '120', small: 'min', title: w, lines: [w, w], keys, words: [] }), note);
    { const s = saidScene({ icon: 'check', top: w, said: w, note: w, keys, page: 'k', words: [] }); if (s) fits(s, note); }
    fits(scoreScene({ title: w, score: 3, of: 5, lines: ['The AI wrote this quiz', '> New questions'], keys, words: [] }), note);
    fits(talkScene({ time: '12:30 left', late: false, count: '1/5', now: w, done: false, next: [w, w], mic: 'Mic on', keys, words: [] }), note);
    fits(pickOne({ top: w, icon: 'clock', name: w, about: w, at: 0, of: 6, bottom: keys, words: [] }), note);
  }
  assert.equal(stepScene({ at: 1, of: 2, title: 'T', step: LONG.repeat(4), foot: ['k'], words: [] }), null, 'a step too long for it stays words, whole');
  const text = (s) => s.texts.map((t) => t.text).join('\n');
  assert.match(text(stepScene({ at: 1, of: 2, title: 'T', step: LONG, foot: ['k'], words: [] })).replace(/\s+/g, ' '), new RegExp(LONG), 'nothing of a step is cut');
});
test('the line with the touches is a line of its own at the lower edge, and a line is as wide as the display', () => {
  assert.deepEqual(parted('Pancakes\n\nMix it.\n\nDown: next   Tap: ask'), { body: 'Pancakes\n\nMix it.', foot: 'Down: next   Tap: ask' });
  assert.equal(parted('清单\n轻点：打勾  滑动：移动').foot, '轻点：打勾  滑动：移动');
  for (const s of ['Mix it.\nAnd wait.', 'one line', 'Up: one line']) assert.equal(parted(s), null, s);
  const [line] = wrap('Lift the lid a little so that it lets the steam out, then wait until all of it is gone.'); assert.ok(line.length > 48 && pixelsOf(line) <= 540, line);
  assert.ok(widthOf(line) <= LINE_WIDTH);
});

// ---- the tools where the glasses can take pictures (a stand-in canvas; nothing is painted here)
function worn(more = {}) {
  const pen = { font: '', measureText: (t) => ({ width: (pixelsOf(t) * parseFloat(pen.font.match(/([\d.]+)px/)[1])) / 17 }) };
  globalThis.document ??= { createElement: () => ({ getContext: () => pen }) };
  const it = { now: new Date(2026, 11, 22, 14, 0).getTime(), text: '', scene: null, voice: null, sent: [], home: 0 };
  it.tools = makeTools({ draw: (text, full, picture, scene, voice) => Object.assign(it, { text, scene: scene ?? null, voice: voice ?? null }), home: () => { it.home++; it.text = it.tools.note; it.scene = null; }, current: () => it.text, now: () => it.now,
    get: async () => ({}), post: async (name, body) => { it.sent.push([name, body]); return more.post ? more.post(name, body) : { ok: true }; }, ask: () => {}, hear: async (on) => more.hear?.(on) ?? true, deaf: () => {}, sheet: () => {}, voice: () => true });
  it.all = () => it.scene.texts.map((t) => t.text).join('\n'); it.shapes = () => JSON.stringify(it.scene.pictures.map((p) => p.key)); it.bottom = () => it.scene.texts.at(-1).text; it.pass = (s) => { for (let i = 0; i < s; i++) { it.now += 1000; it.tools.tick(); } };
  return it;
}
test('focus: a ring that empties, the minutes large in it, and both touches on one line', () => {
  const g = worn(); g.tools.take({ kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' }); fits(g.scene, 'focus');
  assert.match(g.shapes(), /circle[^]*"text\\":\\"25\\"[^]*Focus, round 1/); assert.equal(g.bottom(), 'Tap: pause   Double tap: close, it runs on'); assert.match(g.all(), /until (14:25|2:25 PM)/);
  g.pass(10 * 60); assert.match(g.shapes(), /"arc\\":\[104,104,90,144,360\]/, 'as much of the ring as there is time left'); fits(g.scene, 'focus later');
  g.tools.tap(); assert.match(g.shapes(), /paused/); assert.equal(g.bottom(), 'Tap: go on   Double tap: end'); g.tools.tap();
  g.pass(16 * 60); assert.match(g.shapes(), /cup[^]*Time to rest/); fits(g.scene, 'rest'); g.pass(6 * 60); assert.match(g.shapes(), /The rest is over/); assert.equal(g.bottom(), 'Tap: start round 2   Double tap: end');
  g.tools.take({ kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'zh' }); assert.match(g.shapes(), /专注，第 1 轮/); fits(g.scene, 'zh');
});
test('quiz: after an answer the question is still there and the right answer is the largest; a question being written shows the ring and the way out', async () => {
  const g = worn({ post: () => new Promise(() => {}) }), q = (ask) => ({ ask, choices: ['Saturn', 'Jupiter'], right: 1 });
  g.tools.take({ kind: 'quiz', title: 'Planets', about: 'planets', of: 5, questions: [q('Which planet is the largest?')], lang: 'en' }); g.tools.tap();
  assert.match(g.all(), /Which planet is the largest\?/); assert.ok(g.scene.texts[0].dim); assert.match(g.shapes(), /"text\\":\\"Jupiter\\",\\"at\\":\[2,46\],\\"size\\":46,\\"bold\\":true/); assert.match(g.all(), /You said: Saturn/); fits(g.scene, 'answer');
  g.tools.tap(); assert.equal(g.voice?.main, 'Writing question 2 of 5'); assert.equal(g.voice.bottom, 'Double tap: close'); assert.match(g.text, /Writing question 2 of 5[^]*Double tap: close/);
  const was = JSON.stringify(g.voice.shapes); g.pass(4); assert.notEqual(JSON.stringify(g.voice.shapes), was, 'the ring goes round'); g.tools.close(); assert.equal(g.home, 1);
});
test('kept: the words are large beside a sign, the day is dim, and the touches are one line', async () => {
  const g = worn(), soon = () => new Promise((r) => { setTimeout(r, 5); });
  g.tools.take({ kind: 'kept', do: 'keep', id: 'a', text: 'I parked on level 3, row F', lang: 'en' }); assert.match(g.shapes(), /I parked on level 3/); assert.match(g.all(), /^Keep this\?/); fits(g.scene, 'keep');
  g.now += 1000; g.tools.tap(); await soon(); assert.match(g.shapes(), /check/); assert.match(g.all(), /^Kept\./); assert.equal(g.bottom(), 'Tap: talk   Down: undo   Double tap: close'); fits(g.scene, 'kept');
  g.tools.take({ kind: 'kept', do: 'show', items: [{ id: 'a', text: 'I parked on level 3, row F', at: g.now }], lang: 'en' }); assert.match(g.scene.texts[0].text, /^You said, today/); assert.ok(g.scene.texts[0].dim); fits(g.scene, 'said');
  g.tools.take({ kind: 'kept', do: 'show', items: [{ id: 'a', text: LONG.repeat(3), at: g.now }], lang: 'en' }); assert.equal(g.scene, null, 'long words stay text, in pages');
});
test('the open list says how much is left on the first screen, and a swipe down opens it, but not before the steps', () => {
  const g = worn(), list = { kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs', 'bread'], lang: 'en' };
  g.tools.take(list); g.tools.tap(); g.tools.close(); assert.equal(g.tools.note, 'Shopping list: 2 left'); assert.equal(g.tools.down(), true); assert.equal(g.tools.open, 'list');
  g.tools.tap(); g.tools.tap(); g.tools.close(); assert.equal(g.tools.note, 'Shopping list: all done');
  g.tools.take({ kind: 'steps', do: 'start', title: 'Tyre', steps: ['Stop', 'Lift'], at: 0, lang: 'en' }); g.tools.close(); assert.match(g.tools.note, /Shopping list/); g.tools.down(); assert.equal(g.tools.open, 'steps');
});
test('a timer without a name is not mistaken for a time of day on the first screen', () => {
  for (const [lang, seconds, want] of [['en', 1200, /^20 min timer: up at \d/], ['zh', 1200, /^20分钟计时：.+到时$/], ['zh-Hant', 1200, /^20分鐘計時：.+到時$/], ['zh', 90, /^1分30秒计时：/], ['en', 20, /^0:20 timer: up at/]]) {
    const g = worn(); g.tools.take({ kind: 'timer', do: 'start', seconds, label: '', lang }); g.tools.close(); assert.match(g.tools.note, want);
  }
});
test('what somebody asked: in every arrangement it fits, keeps to its edges, and the question stays where it is when the sentence comes', () => {
  for (const w of ['Milk?', LONG, ZH, LONG.repeat(3), ZH.repeat(6), 'x'.repeat(200)]) for (const after of ['', w]) {
    const base = { top: `● MIC ON   ${w}`, asked: w, after, keys: 'Tap: back', words: [] }, parts = askedParts(w), all = [askedScene({ ...base, place: false }), askedScene({ ...base, place: true }), ...parts.map((part) => askedScene({ ...base, place: true, part, source: 'Office lease, page 4', also: 'Also in: Lease 2023, page 2' }))];
    for (const s of all) {
      fits(s, w.slice(0, 9)); assert.match(s.texts[0].text, /^● MIC ON/); assert.ok(!s.texts[0].dim); assert.equal(s.texts.at(-1).y, 256);
      for (const p of s.pictures) { assert.equal(p.x, 16); assert.ok(p.x + p.w <= 560 && p.y + p.h <= 250); for (const t of JSON.parse(p.key).filter((x) => x.text)) { assert.ok([36, 24, 20].includes(t.size) && [15, 4].includes(t.light)); assert.ok(t.at[1] - t.size * 0.61 >= -0.01 && t.at[1] + t.size * 0.61 <= p.h, `${t.text}: ${t.at} in ${p.h}`); } }
    }
    const places = (s) => JSON.stringify([s.page, s.texts.map((t) => [t.x, t.y, t.w, t.h, t.dim]), s.pictures.map((p) => [p.x, p.y, p.w, p.h])]), asked = (s) => JSON.parse(s.pictures[0].key).map((t) => [t.text, t.at, t.size]);
    for (const s of all.slice(2)) { assert.equal(places(s), places(all[1]), 'the same arrangement: no new page, no flicker'); assert.deepEqual(asked(s), asked(all[1]), 'the question does not move'); }
    const whole = parts.map((p) => p.lines.map((l) => l.replace(/^\.\.\.|\.\.\.$/g, '')).join('')).join('').replace(/\s/g, ''); assert.equal(whole, w.replace(/\s/g, ''), 'nothing of a sentence is left out');
    parts.forEach((p, i) => { assert.equal(p.lines.at(-1).endsWith('...'), i < parts.length - 1); assert.equal(p.lines[0].startsWith('...'), i > 0); });
  }
});
test('listening along where the glasses take pictures: MIC ON is a text of its own, and so is the paper, and no other screen is left without it', async () => {
  let heard; const g = worn({ post: (name) => (name.startsWith('captions-hear') ? { text: 'How much notice do we give?' } : { words: 'How much notice do we give?', after: '', places: [{ name: 'Office lease.pdf', page: 4, key: 'Either party may end this lease with six months of notice.' }, { name: 'Lease 2023.pdf', page: 2, key: 'Three months.' }] }), hear: (on) => { heard = on; return true; } });
  const soon = () => new Promise((r) => { setTimeout(r, 5); }), voice = Uint8Array.from({ length: 3200 }, (_, i) => (i % 2 ? (i % 80 < 40 ? 12 : 244) : 0));
  g.tools.take({ kind: 'captions', do: 'start', listen: true, lang: 'en' }); g.tools.tap(); await soon(); for (let i = 0; i < 40; i++) { heard(i > 5 && i < 28 ? voice : new Uint8Array(3200)); g.now += 100; }
  g.tools.tap(); await soon(); fits(g.scene, 'asked'); assert.match(g.scene.texts[0].text, /^● MIC ON/); assert.match(g.shapes(), /How much notice[^]*with six[^]*Office lease, page 4[^]*Also in: Lease 2023, page 2/); assert.equal(g.bottom(), 'Tap: back   Up: all words   Down: other paper');
  g.tools.down(); assert.match(g.shapes(), /Three months\.[^]*Lease 2023, page 2/); assert.equal(g.bottom(), 'Tap: back   Up: first paper'); g.tools.up(); g.tools.up(); assert.equal(g.scene, null); assert.match(g.text, /^● MIC ON/); g.tools.down(); assert.ok(g.scene);
  g.tools.rest(); assert.equal(g.scene, null); assert.match(g.text, /^Microphone off/);
});
