// The drawn screens of the list, the steps, the quiz, a talk and Help (glasses/scenes.js, pick.js), without
// painting them: they fit on the display, take no more than the glasses allow, and leave nothing out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listScene, stepScene, questionScene, answerScene, scoreScene, talkScene, ringScene, saidScene, askedScene, cardScene, yesScene, severalScene } from '../glasses/scenes.js';
import { pickOne } from '../glasses/pick.js';
import { L, MARK, SIGN, RING, sign } from '../glasses/lens.js';
import { linesOf, pagesOf, cardScreen, newCard, widthOf as dotsOf, PAGE_WIDTH } from '../glasses/card.js';
import chartTool from '../glasses/bars.js';
import { homePicture, firstPicture, shortPicture, pairPicture, listenShapes, thinkShapes } from '../glasses/voice.js';
import { dayPicture } from '../glasses/day.js';
import { pieces } from '../glasses/display.js';
import { makeTools } from '../glasses/index.js';
import { withHold } from '../glasses/menu.js';
import { parted, pixelsOf, widthOf, wrap, wrapDots, LINE_WIDTH } from '../glasses/text.js';

const LONG = 'a very long line that goes on and on until it has been cut off somewhere, and then a little more of the same', ZH = '很长的一行字一直写下去写到电脑把它截断为止所以这里已经很长很长了还要再长一点点';
/** AM or PM stands right after the digits of the time, and the digits right after 上午 or 下午. */
const gapOf = (first, then) => then.at[0] - first.at[0] - (pixelsOf(first.text) * first.size) / 17;
const besides = (one, shapes) => { const find = (form) => shapes.map(([s]) => s).find((s) => form.test(s.text)), digits = find(/^\d+:\d\d$/), before = find(/^[上下]午$/), [first, then] = before ? [before, digits] : [digits, find(/^[AP]M$/)]; return Boolean(first) && then === one && gapOf(first, then) > 4 && gapOf(first, then) < 20; };
/** What in a picture has a size, a width, a light or a left edge that is not in lens.js, or stands too low: every screen is made of the same few numbers. */
function odd(s) {
  const out = [], shapes = [], within = (list, x = 0, y = 0) => { for (const one of list) if (one.group) within(one.group, x + one.at[0], y + one.at[1]); else shapes.push([one, x, y]); };
  if (s.shapes) within(s.shapes); else for (const p of s.pictures) within(JSON.parse(p.key), p.x, p.y);
  const lefts = [L.left, L.mark, L.sign, L.ring, L.left - L.ink.hero, L.left - L.ink.timer], middles = [SIGN.x, RING.x, MARK], lights = [L.on, L.quiet, L.track];
  for (const [one, dx, dy] of shapes) {
    const no = (why) => out.push(`${why}: ${JSON.stringify(one)}`), x = (one.at ?? one.circle ?? one.arc ?? one.path)[0] + dx;
    for (const light of [one.light, one.line, one.fill]) if (light !== undefined && !lights.includes(light)) no('light');
    if (one.width !== undefined && ![L.line, L.share, L.bell].includes(one.width)) no('width');
    if (one.text !== undefined) {
      const lines = one.lines ?? 1, y = one.at[1] + dy;
      if (!Object.values(L.size).includes(one.size)) no('size'); if (one.light === L.track) no('words too dark');
      if (!(one.align === 'right' ? x === L.right : one.align === 'center' ? middles.includes(x) : lefts.includes(x) || besides(one, shapes))) no('left edge');
      if (y + (lines === 1 ? one.size / 2 : 0) > L.last + 2) no('too low');
    } else if (one.icon) { if (!Object.values(L.icon).includes(one.size) || !middles.includes(x)) no('icon'); } else if (one.path) { if (x !== L.left + L.share / 2) no('left edge'); } else if (!middles.includes(x)) no('ring');
  }
  for (const p of s.pictures ?? []) if (p.y + p.h > L.last) out.push(`a picture down to ${p.y + p.h}`);
  for (const t of s.texts ?? []) if (![L.left, L.mark, L.sign, L.ring].includes(t.x) && t.x + t.w < L.right) out.push(`text at ${t.x}`);
  return out;
}
function fits(s, note) {
  assert.ok(s.texts.length <= 7, note); assert.ok(s.pictures.flatMap(pieces).length <= 4, `${note}: too many images`);
  for (const p of [...s.texts, ...s.pictures]) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 576 && p.y + p.h <= 288, `${note}: ${JSON.stringify(p)}`);
  for (const t of s.texts) { const lines = t.text.split('\n'); assert.ok(lines.length * 27 <= t.h, note); for (const l of lines) assert.ok(pixelsOf(l) <= t.w, `${note}: "${l}" in ${t.w}`); }
  assert.deepEqual(odd(s), [], `${note}: not in lens.js`);
  s.texts.forEach((a, i) => s.texts.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h - 2 <= b.y || b.y + b.h - 2 <= a.y, `${note}: ${JSON.stringify([a, b])}`)));
}
test('every drawn screen fits, with short words and with the longest ones', () => {
  for (const w of ['Milk', LONG, ZH]) {
    const item = (done) => ({ text: w, done }), keys = 'Swipe: move   Tap: tick', note = w.slice(0, 9);
    for (const n of [0, 1, 3, 6]) for (const of of [0, 1, 2, 4, 7]) for (const mark of ['', '(not from Work IQ)']) fits(listScene({ title: w, count: '3/12', before: Array(of).fill(item(true)), chosen: item(false), after: Array(n).fill(item(true)), more: (n) => `and ${n} more`, note: mark, clock: '10:59 PM', keys, words: [] }), note);
    for (const foot of [[keys], [w === LONG ? 'Timer: 1:59 left' : keys, 'The AI wrote these steps and can be wrong.', keys]]) { const s = stepScene({ at: 12, of: 20, title: w, clock: '10:59 PM', step: w, foot, words: [] }); assert.ok(s); fits(s, note); }
    for (const n of [2, 3, 4]) fits(questionScene({ title: w, count: '1/5', ask: w, choices: Array(n).fill(w), at: 1, keys, page: 0, words: [] }), `${note} ${n}`);
    fits(answerScene({ title: w, count: '1/5', ask: w, right: false, said: 'Not quite. It is:', answer: w, yours: `You said: ${w}`, keys, page: 'a', words: [] }), note);
    for (const lines of [[], [w], [{ text: w, lit: true, most: 2 }, w, w]]) fits(ringScene({ title: w, clock: '10:59 PM', share: 0.4, number: '120', unit: 'min', name: w, lines, keys, words: [] }), note);
    fits(ringScene({ title: w, clock: '1:00', share: 1, icon: 'bell', blank: true, name: w, keys, words: [] }), note);
    fits(severalScene({ rows: [{ icon: 'clock', words: w, state: 'done' }, { icon: 'list', words: w, state: 'back' }, { words: w, state: 'not' }, { words: w, state: 'asks' }], at: 1, keys, words: [] }), note);
    { const s = saidScene({ icon: 'check', top: w, said: w, note: w, keys, page: 'k', words: [] }); if (s) fits(s, note); }
    fits(scoreScene({ title: w, score: 3, of: 5, lines: ['The AI wrote this quiz', '> New questions'], keys, words: [] }), note);
    fits(talkScene({ time: '12:30 left', late: false, count: '1/5', now: w, done: false, next: [w, w], mic: 'Mic on', keys, words: [] }), note);
    fits(pickOne({ title: w, count: '1/6', icon: 'clock', name: w, about: w, bottom: keys, words: [] }), note);
    for (const answer of ['', w]) for (const extra of ['', 'Sample: this is made up.']) { const s = cardScene({ title: w, count: '3/20', asked: w, answer, note: extra, keys, page: 'c', words: [] }); if (s) fits(s, note); else assert.notEqual(w, 'Milk'); }
    for (const foot of [[keys], ['This can not be undone here.', keys]]) { const s = yesScene({ icon: 'list', title: 'Do this?', head: w, note: 'Sample', fields: [['due', 'tomorrow']], all: ['a'], foot, page: 'y', words: [] }); if (s) fits(s, note); else assert.notEqual(w, 'Milk'); }
    for (const lang of ['en', 'zh', 'zh-Hant']) {
      for (const notes of [[], [{ text: w, opens: true }], [{ text: w, opens: true }, { text: w }]]) assert.deepEqual(odd(homePicture({ lang, time: '10:59', notes, nth: 3, words: '' })), [], note);
      for (const s of [firstPicture({ lang, words: '' }), firstPicture({ lang, kind: 'cloud', words: '' }), firstPicture({ lang, off: 'ai', words: '' }), homePicture({ lang, time: '12:59 PM', off: 'ai', nth: 3, words: '' }), shortPicture({ lang, which: 'nothing', hint: w, words: '' }), pairPicture({ lang, names: w, large: w, lines: [w, w], words: '' })]) assert.deepEqual(odd(s), [], note);
      for (const shapes of [listenShapes('Listening'), thinkShapes('Thinking', 2)]) assert.deepEqual(odd({ shapes }), []);
    }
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

test('no line begins with a comma, a full stop or a closing mark, in either language', () => {
  const said = ['一二三四五六七八九十，一二三四五六七八九十。好！真的？对：是；', '我们用Python，然后用Excel。（好的）他说“可以”、「行」', '中文,中文.中文!中文?中文)中文'].map((s) => s.repeat(3));
  const clean = (lines, s, why) => { for (const l of lines) assert.doesNotMatch(l.trim(), /^[，。、！？：；,.!?)）」”]|[（「“]$/, `${why}: ${s}: ${lines.join(' / ')}`); };
  for (const s of said) {
    for (let w = 8; w <= 30; w++) clean(wrap(s, w, 99), s, `wrap ${w}`);
    for (let d = 140; d <= 540; d += 7) { clean(wrapDots(s, d, 99), s, `wrapDots ${d}`); const lines = linesOf(s, d); clean(lines, s, `card ${d}`); assert.equal(lines.join(''), s); }
    clean(pagesOf(s.repeat(8)).flatMap((p) => linesOf(p)), s, 'pages');
  }
});
test('a long title of a chart is one line, and the sign that is off can be seen', () => {
  const tool = chartTool.create({ open: () => true }), title = 'Comparison of the energy used by household appliances in a year';
  for (const [lang, name] of [['en', title], ['zh', '各类家用电器每年耗电量的详细比较和说明（千瓦时），按房间分开']]) {
    tool.take({ lang, title: name, byAi: true, rows: [{ name: 'Oven', value: 1, text: '1' }] });
    const s = tool.screen(); assert.ok(pixelsOf(s.texts[0].text) <= 540 && /\.\.\.$/.test(s.texts[0].text), s.texts[0].text);
  }
  for (const icon of ['cross', 'micOff']) assert.deepEqual(sign(icon, false).map((s) => s.line ?? s.light), [L.quiet, L.quiet]);
});
test('once the computer is back the microphone is not crossed out any more: a tap talks', () => {
  const icon = (which) => shortPicture({ lang: 'en', which, words: '' }).shapes.find((s) => s.icon).icon;
  assert.deepEqual(['nothing', 'noConnection', 'connected'].map(icon), ['micOff', 'micOff', 'mic']);
});
test('a bottom line that is too long keeps the mark and the remark; what a tap does gives way, then the page count', () => {
  const long = { en: ['(not from Work IQ)', 'The model could not say it in Mandarin.', /Down: tell me more$/], zh: ['（未使用 Work IQ）', '模型没能用中文说，请换个说法再问一次试试看。', /下滑：说得更多$/] };
  for (const [lang, [mark, note, hint]] of Object.entries(long)) {
    const { bottom } = cardScreen(newCard('q', { lang, writing: false, turn: 't', parts: ['word '.repeat(200)], at: 9, mark, note }));
    assert.doesNotMatch(bottom, hint); assert.ok(bottom.includes(mark) && (bottom.includes(note) || /\d\/\d.*\.\.\.$/.test(bottom)) && dotsOf(bottom) <= PAGE_WIDTH, bottom);
  }
});
test('the yes: the first field name stays clear of the sign, and as much still fits', () => {
  const at = (s, name) => JSON.parse(s.pictures[0].key)[0].group.find((x) => x.text === name).at[1];
  const ask = (value, foot = ['k']) => yesScene({ icon: 'list', title: 'Do this?', head: 'Send a message', fields: [['channel', value]], all: ['a'], foot, words: [] });
  assert.ok(at(ask('#team'), 'channel') - L.size.small / 2 >= SIGN.y + SIGN.r + L.line / 2 + 8);
  let most = 0; while (ask('word '.repeat(most + 1).trim())) most++;          // a full screen still comes up where it did
  assert.ok(at(ask('word '.repeat(most).trim()), 'channel') >= SIGN.y + SIGN.r + 14 && most > 30, `${most}`);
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
test('the time of day at the top of an open step and an open list goes on: at most one more drawing a minute, and nothing is read out for it', () => {
  worn(); const steps = { kind: 'steps', do: 'start', title: 'Pancakes', need: [], steps: [{ text: 'Mix it all.', seconds: 0 }, { text: 'Turn it over.', seconds: 0 }] }, list = { kind: 'list', do: 'start', title: 'Shopping', items: ['Milk', 'Eggs'] };
  for (const [lang, two, ten] of [['en', /2:00 PM|14:00/, /2:10 PM|14:10/], ['zh', /下午2:00|14:00/, /下午2:10|14:10/], ['zh-Hant', /下午2:00|14:00/, /下午2:10|14:10/]]) for (const tool of [steps, list]) {
    let clock = new Date(2026, 11, 22, 14, 0).getTime(), at = null, on = '', drawings = 0; const said = [], tools = makeTools({ draw: (t, full, p, drawn) => { on = t; at = drawn; drawings++; }, say: (t) => said.push(t), now: () => clock, confirms: true, get: async () => ({}), post: async () => ({}) });
    tools.take({ ...tool, lang }); tools.shown(on); const top = () => at.texts.map((t) => t.text).join('\n'), read = said.length, from = drawings; assert.match(top(), two, tool.kind);
    for (let i = 0; i < 600; i++) { clock += 1000; tools.tick(); }
    assert.match(top(), ten, `${tool.kind}, ten minutes later`); assert.equal(drawings - from, 10); assert.equal(said.length, read);
  }
});
test('focus: a ring that empties, the minutes large in it, and both touches on one line', () => {
  const g = worn(); g.tools.take({ kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' }); fits(g.scene, 'focus');
  assert.match(g.shapes(), /circle[^]*"text\\":\\"25\\"[^]*Round 1/); assert.equal(g.bottom(), 'Tap: pause   Double tap: close, it runs on'); assert.match(g.shapes(), /until (14:25|2:25 PM)/); assert.match(g.all(), /^Focus\n/);
  g.pass(10 * 60); assert.match(g.shapes(), /"arc\\":\[108,138,88,0,216\]/, 'as much of the ring as there is time left'); fits(g.scene, 'focus later');
  g.tools.tap(); assert.match(g.shapes(), /Paused/); assert.equal(g.bottom(), 'Tap: go on   Double tap: end'); g.tools.tap();
  g.pass(16 * 60); assert.match(g.shapes(), /cup[^]*Time to rest/); fits(g.scene, 'rest'); g.pass(6 * 60); assert.match(g.shapes(), /The rest is over/); assert.equal(g.bottom(), 'Tap: start round 2   Double tap: end');
  g.tools.take({ kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'zh' }); assert.match(g.shapes(), /第 1 轮/); fits(g.scene, 'zh');
});
test('quiz: after an answer the question is still there and the right answer is the largest; a question being written shows the ring and the way out', async () => {
  const g = worn({ post: () => new Promise(() => {}) }), q = (ask) => ({ ask, choices: ['Saturn', 'Jupiter'], right: 1 });
  g.tools.take({ kind: 'quiz', title: 'Planets', about: 'planets', of: 5, questions: [q('Which planet is the largest?')], lang: 'en' }); g.tools.tap();
  assert.match(g.all(), /Which planet is the largest\?/); assert.ok(g.scene.texts[0].dim); assert.match(g.shapes(), /"text\\":\\"Jupiter\\",\\"at\\":\[128,148\],\\"size\\":36,\\"bold\\":true/); assert.match(g.shapes(), /You said: Saturn/); fits(g.scene, 'answer');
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
  for (const [lang, seconds, want] of [['en', 1200, /^20 min timer: up at \d/], ['zh', 1200, /^20分钟计时：.+到点$/], ['zh-Hant', 1200, /^20分鐘計時：.+到點$/], ['zh', 90, /^1分30秒计时：/], ['en', 20, /^0:20 timer: up at/]]) {
    const g = worn(); g.tools.take({ kind: 'timer', do: 'start', seconds, label: '', lang }); g.tools.close(); assert.match(g.tools.note, want);
  }
});
test('what somebody asked: it fits and keeps to its edges, also a very long question with what followed it', () => {
  for (const w of ['Milk?', LONG, ZH, LONG.repeat(3), ZH.repeat(6), 'x'.repeat(200)]) for (const after of ['', w]) {
    const s = askedScene({ top: `● MIC ON   ${w}`, asked: w, after, keys: 'Tap: back', words: [] });
    fits(s, w.slice(0, 9)); assert.match(s.texts[0].text, /^● MIC ON/); assert.ok(!s.texts[0].dim); assert.equal(s.texts.at(-1).y, 256);
  }
});
test('listening along where the glasses take pictures: MIC ON is a text of its own, and no other screen is left without it', async () => {
  let heard; const g = worn({ post: (name) => (name.startsWith('captions-hear') ? { text: 'How much notice do we give?' } : { words: 'How much notice do we give?', after: '' }), hear: (on) => { heard = on; return true; } });
  const soon = () => new Promise((r) => { setTimeout(r, 5); }), voice = Uint8Array.from({ length: 3200 }, (_, i) => (i % 2 ? (i % 80 < 40 ? 12 : 244) : 0));
  g.tools.take({ kind: 'captions', do: 'start', listen: true, lang: 'en' }); g.tools.tap(); await soon(); for (let i = 0; i < 40; i++) { heard(i > 5 && i < 28 ? voice : new Uint8Array(3200)); g.now += 100; }
  g.tools.tap(); await soon(); fits(g.scene, 'asked'); assert.match(g.scene.texts[0].text, /^● MIC ON/); assert.match(g.shapes(), /How much notice/); assert.equal(g.bottom(), 'Tap: back   Up: all words');
  g.tools.up(); assert.equal(g.scene, null); assert.match(g.text, /^● MIC ON/); g.tools.down(); assert.ok(g.scene);
  g.tools.rest(); assert.equal(g.scene, null); assert.match(g.text, /^Microphone off/);
});
const TIMER = { kind: 'timer', do: 'start', lang: 'en' }, LANGS = ['en', 'zh', 'zh-Hant'];
test('timer: digits, bar and name fit in every language, short, over an hour and with a long name; the digits do not take the bar along', () => {
  for (const lang of LANGS) for (const [seconds, label] of [[300, 'tea'], [3899, 'slow-cooked beef'], [80000, LONG], [50, ''], [600, ZH]]) {
    const g = worn(), note = `${lang} ${seconds}`; g.tools.take({ ...TIMER, lang, seconds, label });
    for (const does of [() => {}, () => g.pass(7), () => g.tools.tap(), () => g.tools.tap(), () => g.tools.up(), () => g.tools.down()]) { does(); fits(g.scene, note); assert.equal(g.scene.texts.at(-1).text.split('\n').length, 1, 'the touches are one line'); }
    assert.equal(g.scene.pictures.length, 2); assert.ok(g.scene.pictures[0].y + g.scene.pictures[0].h <= g.scene.pictures[1].y);
  }
  const g = worn(); g.tools.take({ ...TIMER, seconds: 36000, label: 'roast' }); g.pass(1); const was = g.scene; g.pass(5);
  assert.notEqual(g.scene.pictures[0].key, was.pictures[0].key, 'the digits go on'); assert.equal(g.scene.pictures[1].key, was.pictures[1].key, 'the bar is not sent again for five seconds of ten hours');
});
test('timer: a swipe takes a minute off or puts one on, never the last one', () => {
  const g = worn(), left = () => g.tools.note; g.tools.take({ ...TIMER, seconds: 150, label: 'tea' }); assert.match(g.bottom(), /Up: \+1, down: -1 min/);
  assert.match(g.shapes(), /2:30/); g.tools.down(); assert.match(g.shapes(), /1:30/); g.tools.down(); assert.match(g.shapes(), /0:30/); g.tools.down(); assert.match(g.shapes(), /0:30/, 'less than a minute stays'); g.tools.up(); assert.match(g.shapes(), /1:30/); assert.ok(left() !== undefined);
  g.tools.take({ ...TIMER, seconds: 600, label: 'rice' }); g.tools.down(); assert.match(g.all(), /2 timers/, 'with several a swipe down shows them all'); fits(g.scene, 'the list'); assert.match(g.shapes(), /"text\\":\\"Rice/);
});
test('timer: with "Hold: talk" put in, the lowest line still names the swipes, for one timer and for several, running and paused', () => {
  const says = { en: [/ {3}Up: \+1, down: -1 min {3}/, / {3}Up: \+1 ?m(?:in)? {3}Down: list {3}/], zh: [/ {3}上下滑：加减1分钟 {3}/, / {3}上滑\+1分，下滑列表 {3}/], 'zh-Hant': [/ {3}上下滑：加減1分鐘 {3}/, / {3}上滑\+1分，下滑列表 {3}/] };
  for (const lang of LANGS) {
    const g = worn(), low = () => withHold(g.bottom()); g.tools.take({ ...TIMER, lang, seconds: 600, label: 'pasta' });
    for (const swipes of says[lang]) {
      for (const _ of ['running', 'paused']) { assert.match(low(), swipes, lang); assert.match(low(), /Hold: talk|按住：[说說][话話]/); assert.ok(pixelsOf(low()) <= 552, `${low()}: ${pixelsOf(low())}`); g.tools.tap(); }
      g.tools.take({ ...TIMER, lang, seconds: 1800, label: 'cake' }); g.tools.tap();        // the list of both: a tap opens the one just set
    }
  }
});
test("time's up: the ring blinks as a whole, the name and the words stay, and a tap ends it", () => {
  for (const lang of LANGS) for (const label of ['pasta', '', LONG]) {
    const g = worn(), note = `${lang} ${label}`; g.tools.take({ ...TIMER, lang, seconds: 600, label }); g.pass(600); fits(g.scene, note);
    const lit = g.scene; assert.match(g.shapes(), /bell/); assert.doesNotMatch(g.shapes(), /0:0|ago|前/); g.pass(1); fits(g.scene, note); assert.doesNotMatch(g.shapes(), /bell|circle/, 'dark for a second');
    if (g.scene.pictures.length === 3) assert.equal(g.scene.pictures.at(-1).key, lit.pictures.at(-1).key, 'the words beside it are not sent again'); assert.match(g.text, /█|\u3000/);
    g.pass(15); assert.match(g.shapes(), lang === 'en' ? /0:15 ago/ : /0:15前/); fits(g.scene, note); g.pass(1); g.tools.tap(); assert.equal(g.home, 1); assert.equal(g.tools.note, '');
  }
  const two = worn(); two.tools.take({ ...TIMER, timers: [{ seconds: 60, label: LONG }, { seconds: 60, label: 'eggs' }] }); two.pass(80); fits(two.scene, 'two'); assert.match(two.shapes(), /One more is up too/); assert.match(two.text, /One more is up too/); two.pass(1); two.tools.tap(); assert.match(two.shapes(), /Eggs/); assert.doesNotMatch(two.shapes(), /One more/); two.pass(1); two.tools.tap(); assert.equal(two.home, 1);
  const hour = worn(), at = hour.now + 1800000, d = new Date(at); hour.tools.take({ ...TIMER, seconds: 1800, label: 'call home', at, clock: d.getHours() * 60 + d.getMinutes() }); fits(hour.scene, 'reminder'); assert.match(hour.shapes(), /in 30 min[^]*Works while CanUEven/); assert.match(hour.text, /14:30|2:30 PM/);
  hour.pass(1800); assert.match(hour.shapes(), /Time's up[^]*Call home[^]*(?:14:30|2:30 PM)/); assert.match(hour.text, /Call home\n(?:14:30|2:30 PM)/);
  // over an app's list and over the steps: what was there comes back
  const over = worn(); over.tools.take({ ...TIMER, seconds: 60, label: 'tea' }); over.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk'], lang: 'en' }); over.pass(61); assert.match(over.shapes(), /bell|Time's up/); over.pass(1); over.tools.tap(); assert.match(over.shapes(), /milk/);
});
test('timer: the lowest line names no swipe that does nothing: a minute less in the last one; and a reminder that is paused is counted like a timer', () => {
  for (const [lang, one, both] of [['en', 'Up: +1 min', 'Up: +1, down: -1 min'], ['zh', '上滑：加1分钟', '上下滑：加减1分钟'], ['zh-Hant', '上滑：加1分鐘', '上下滑：加減1分鐘']]) {
    const g = worn(), swipe = () => g.bottom().split('   ')[1]; g.tools.take({ ...TIMER, lang, seconds: 62, label: 'tea' }); assert.equal(swipe(), both); g.pass(2); assert.equal(swipe(), one);
    g.tools.down(); assert.match(g.shapes(), /1:00/); g.tools.tap(); assert.equal(swipe(), one, 'paused'); g.tools.up(); assert.equal(swipe(), both); g.tools.down(); assert.match(g.shapes(), /1:00/);
    const h = worn(); h.tools.take({ ...TIMER, lang, seconds: 7200, at: h.now + 7200000, clock: 16 * 60, label: 'call home' }); h.tools.take({ kind: 'timer', do: 'pause', lang }); assert.equal(h.bottom().split('   ')[1], both); h.tools.down(); assert.match(h.shapes(), /1:59:00/);
  }
});
test('the clock is drawn in every language, and says what runs on behind it', () => {
  for (const lang of LANGS) { const g = worn(); g.tools.take({ kind: 'clock', lang }); fits(g.scene, lang); g.tools.take({ ...TIMER, lang, seconds: 60, label: LONG }); g.tools.take({ kind: 'clock', lang }); fits(g.scene, lang); assert.match(g.text, /up at|到点|到點/); }
});
test('the time of day is written one way: large digits, and AM/PM or 上午/下午 small and quiet right beside them, in the language of the screen', () => {
  const real = Intl.DateTimeFormat; Intl.DateTimeFormat = function (...with_) { const f = new real(...with_), was = f.resolvedOptions.bind(f); f.resolvedOptions = () => ({ ...was(), hour12: true }); return f; };
  try {
    for (const lang of LANGS) {
      const g = worn(), zh = lang !== 'en', half = zh ? '下午' : 'PM', time = zh ? '下午2:00' : '2:00 PM', flat = (shapes) => shapes.flatMap((s) => (s.group ? flat(s.group) : s.text === undefined ? [] : [s])), drawn = () => g.scene.pictures.flatMap((p) => JSON.parse(p.key));
      const all = [['first screen', homePicture({ lang, time, words: '' }).shapes], ['the day', dayPicture({ now: g.now, pieces: [{ kind: 'reminder', title: 'x', start: g.now + 3 * 3600000 }], lang, hour12: true }).shapes]];
      g.tools.take({ kind: 'clock', lang }); all.push(['clock', drawn()]); assert.ok(g.text.includes(time), g.text);
      g.tools.take({ ...TIMER, lang, seconds: 3600, label: 'x', at: g.now + 3600000, clock: 15 * 60 }); all.push(['reminder', drawn()]);
      for (const [name, shapes] of all) {
        const said = flat(shapes), digits = said.find((s) => s.size === L.size.hero), side = said.find((s) => s.text === half), note = `${lang} ${name}`;
        assert.match(digits?.text ?? '', /^\d:00$/, `${note}: the digits alone are large`); assert.ok(side?.light === L.quiet && side.size === L.size.title, `${note}: ${half} is there and quiet`);
        const gap = zh ? gapOf(side, digits) : gapOf(digits, side); assert.ok(gap > 4 && gap < 20, `${note}: ${gap} between them`); if (zh) assert.ok(!said.some((s) => /[AP]M/.test(s.text)), `${note}: English`);
      }
    }
  } finally { Intl.DateTimeFormat = real; }
});
test('timers and lists: the rows that nothing follows show the lines before, so that the timer that is up first is in sight', () => {
  /** What the picture says from top to bottom, and how high the chosen one stands. */
  const rows = (g) => g.scene.pictures.flatMap((p) => JSON.parse(p.key).flatMap((s) => (s.group ? s.group.map((x) => ({ ...x, at: [x.at?.[0], (x.at?.[1] ?? 0) + (s.move?.[1] ?? 0)] })) : [s]))).filter((s) => s.text && s.at[0] !== L.left).sort((a, b) => a.at[1] - b.at[1]);
  const said = (g) => rows(g).map((s) => s.text), NAMES = ['Eggs', 'Pasta', 'Rice', 'Cake', 'Bread', 'Stew', 'Wash', 'Nap'];
  const timers = (n) => { const g = worn(); g.tools.take({ ...TIMER, timers: NAMES.slice(0, n).map((label, i) => ({ seconds: 300 * (i + 1), label })) }); return g; };
  for (let n = 2; n <= 5; n++) {
    const g = timers(n); assert.deepEqual(said(g), n < 5 ? NAMES.slice(0, n) : ['Eggs', 'Pasta', 'Rice', 'and 2 more'], 'the first one chosen');
    for (let i = 1; i < n; i++) { g.tools.down(); assert.deepEqual(said(g), NAMES.slice(0, n), `${n} timers, number ${i + 1} chosen`); fits(g.scene, 'timers'); assert.match(g.all(), new RegExp(NAMES.slice(0, n).join('\\n')), 'the words under the picture are the same'); }
  }
  // eggs and pasta run, and the cake is set
  const g = timers(2); g.tools.take({ ...TIMER, seconds: 1800, label: 'cake' }); assert.deepEqual(said(g), ['Eggs', 'Pasta', 'Cake']);
  // more than there is room for: how many stand above, in place of the furthest ones
  const six = timers(6); for (let i = 0; i < 5; i++) six.tools.down(); assert.deepEqual(said(six), ['and 2 more', 'Rice', 'Cake', 'Bread', 'Stew']); fits(six.scene, 'six'); six.tools.up(); assert.deepEqual(said(six), ['and 2 more', 'Rice', 'Cake', 'Bread', 'Stew']);
  const eight = timers(8); eight.tools.down(); eight.tools.down(); assert.deepEqual(said(eight), ['Pasta', 'Rice', 'Cake', 'Bread', 'and 3 more'], 'in the middle it is as it was');
  // a list after adding at the end; a line that needs many rows leaves the others where they were
  const list = worn(); list.tools.take({ kind: 'list', do: 'start', lang: 'en', title: 'Shopping', items: ['milk', 'eggs', 'bread'] }); list.tools.take({ kind: 'list', do: 'add', lang: 'en', items: ['tea'] }); assert.deepEqual(said(list), ['milk', 'eggs', 'bread', 'tea']); fits(list.scene, 'list');
  list.tools.take({ kind: 'list', do: 'add', lang: 'en', items: ['a very long line about something that has to be bought '.repeat(4).trim()] }); assert.equal(said(list).length, 2); fits(list.scene, 'long');
});
test('a list: on a ticked line the lowest line says that a tap takes the tick off, in the picture and in words', () => {
  for (const [lang, tick, untick] of [['en', 'Tap: tick', 'Tap: untick'], ['zh', '轻点：打勾', '轻点：取消打勾'], ['zh-Hant', '輕點：打勾', '輕點：取消打勾']]) {
    const g = worn(), low = () => { assert.equal(g.text.split('\n').at(-1), g.bottom()); return g.bottom().split('   ')[0]; }; g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk', 'eggs'], lang });
    assert.equal(low(), tick); g.tools.tap(); assert.equal(low(), tick, 'on to the eggs'); g.tools.up(); assert.equal(low(), untick); g.tools.tap(); assert.equal(low(), tick); assert.match(g.all(), /0\/2/);
  }
});
test('a list stays one page while its lines are ticked and chosen: a new page is an empty display first', () => {
  for (const words of [['milk', 'eggs', 'bread', 'rice', 'tea', 'oats', 'salt'], ['milk', LONG.slice(0, 90), 'bread', ZH, 'tea', 'oats', 'salt']]) for (let n = 2; n <= words.length; n++) {
    const g = worn(); g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: words.slice(0, n), lang: 'en' });
    const page = () => JSON.stringify([g.scene.page ?? '', g.scene.texts.map((t) => [t.x, t.y, t.w, t.under ? 0 : t.h, Boolean(t.dim)]), g.scene.pictures.flatMap(pieces)]), was = page();
    for (const does of [...Array(n).fill('down'), ...Array(n).fill('up'), ...Array(n).fill('tap')]) { g.tools[does](); fits(g.scene, `${n} ${does}`); assert.equal(page(), was, `${n} lines, after ${does}`); }
  }
});
test('steps: the question about a timer stands where the step stood, as large', () => {
  for (const lang of LANGS) for (const seconds of [600, 4530]) {
    const g = worn(); g.tools.take({ kind: 'steps', do: 'start', lang, title: 'Pancakes', steps: [{ text: 'Mix it' }, { text: 'Let it rest', seconds }, { text: 'Bake it' }] });
    for (let i = 0; i < 4 && !(g.scene && /Let it rest/.test(g.shapes())); i++) g.tools.down();
    const texts = () => g.scene.pictures.flatMap((p) => JSON.parse(p.key)).flatMap((s) => s.group ?? [s]).filter((s) => s.text), step = texts(), page = g.scene.page; assert.equal(step[0].text, '2/3');
    g.tools.down(); assert.ok(g.scene, `${lang}: drawn`); fits(g.scene, `${lang} ${seconds}`); const ask = texts();
    assert.deepEqual(ask[0], step[0], 'the ring and its count stay'); assert.match(ask[1].text, /[?？]$/); assert.equal(ask[1].at[0], step[1].at[0]); assert.ok(ask[1].size >= L.size.text && ask[1].light === L.on); assert.notEqual(g.scene.page, page, 'its words are there before its picture');
    assert.equal(g.scene.texts[0].text, 'Pancakes'); g.tools.up(); assert.match(g.shapes(), /Let it rest/);
  }
});
test('cards: a letter, a sentence and Chinese are drawn whole; a very long answer is shown in words', () => {
  const g = worn(), deck = (cards, lang = 'en') => g.tools.take({ kind: 'cards', lang, title: 'Words', cards, keep: true });
  for (const [front, back] of [['a', 'b'], ['gatto', 'cat'], ['谢谢', 'xièxie'], ['Why does the sky look blue during the day?', 'Because the air scatters the blue part of the light more than the red part']]) for (const lang of LANGS) {
    deck([[front, back], ['x', 'y']], lang); fits(g.scene, front); assert.ok(g.shapes().includes(front)); assert.ok(!g.shapes().includes(`\\"text\\":\\"${back}\\"`), 'not before it is turned'); assert.match(g.scene.texts[0].text, /0\/2$/);
    g.tools.tap(); fits(g.scene, back); assert.ok(g.shapes().includes(front) && g.shapes().includes(back)); assert.ok(g.scene.texts.at(-1).text.length > 10);
  }
  deck([['x', `${LONG} ${LONG}`.slice(0, 200) + ' the end of it all'.repeat(12)]]); g.tools.tap(); assert.equal(g.scene, null); assert.match(g.text, /a very long line/);
  deck(Array.from({ length: 20 }, (_, i) => [`q${i}`, `a${i}`])); assert.match(g.scene.texts[0].text, /0\/20$/); for (let i = 0; i < 20; i++) { g.tools.tap(); if (i === 4) { g.tools.down(); g.tools.tap(); } g.tools.up(); }
  assert.match(g.shapes(), /19\/20/); fits(g.scene, 'the end'); assert.ok(g.all().split('\n').filter((l) => /^(>| {2}) /.test(l)).length <= 4); assert.match(g.all().replace(/\n/g, ' '), /The AI wrote these and can be wrong\./, 'whole, also here');
});
test('talk: the point stands in the text that is there before the picture', () => {
  for (const now of ['Costs went down', LONG, ZH]) {
    const s = talkScene({ time: '5:00 left', late: false, count: '1/3', now, done: false, next: ['Next steps'], mic: 'Mic on', keys: 'Tap: tick', words: [] }), [under] = s.texts.filter((t) => t.under);
    fits(s, now); assert.ok(under && now.replace(/\s/g, '').startsWith(under.text.replace(/\.\.\.$|\s/g, '')), `${now}: ${under?.text}`);
  }
});
test('cards: a long message after "Keep these cards" is not cut to the narrow room beside the ring', async () => {
  const long = 'This computer did not let CanUEven save in its folder. Move the CanUEven folder into your own user folder (not Documents or Desktop).';
  const short = 'Kept on the computer.', said = async (message) => {
    const g = worn({ post: () => { if (message === short) return { id: 'x' }; throw new Error(message); } });
    g.tools.take({ kind: 'cards', lang: 'en', title: 'Words', cards: [['a', 'b']], keep: true }); g.tools.tap(); g.tools.down(); g.tools.tap(); g.tools.up();
    g.tools.down(); g.tools.down(); g.tools.tap(); await new Promise((r) => { setTimeout(r, 5); });      // "Keep these cards"
    return g;
  };
  const g = await said(long), all = g.scene ? g.all() : g.text;
  assert.match(all.replace(/\s+/g, ' '), /not Documents or Desktop\)\./, all); assert.match(all, /Keep these cards[^]*Close/); if (g.scene) fits(g.scene, 'long message');
  assert.ok((await said(short)).scene, 'a short one is drawn beside the ring');
});
test('the yes: every word that is sent is drawn, and stands in the text that is there before the picture; what is too long is read page by page', async () => {
  const g = worn(), soon = () => new Promise((r) => { setTimeout(r, 5); }), ask = (more) => { g.sent.length = 0; g.tools.take({ kind: 'connect', id: 'a', connector: 'My tasks', title: 'Create a page', lines: [], lang: 'en', ...more }); g.now += 700; };
  const shown = (words) => { fits(g.scene, words[0]); const under = g.scene.texts.find((t) => t.under).text.replace(/\s+/g, ' '); for (const w of words) { assert.ok(g.shapes().includes(w) || g.all().includes(w), `drawn: ${w}`); assert.ok(under.includes(w), `under it: ${w}`); } };
  ask({ lines: ['text: Buy milk', 'due: 2026-12-24'], todo: { do: 'add', text: 'Buy milk' } }); shown(['Buy milk', '2026-12-24', 'My tasks']); assert.match(g.all(), /^Add to your to-do list\?/); assert.equal(g.bottom(), "Tap: add it   Double tap: don't"); assert.match(g.text, /^Add to your to-do list\?\nBuy milk\ndue: 2026-12-24\nMy tasks/);
  g.tools.tap(); await soon(); assert.deepEqual(g.sent, [['connect-yes', { id: 'a' }]]); assert.match(g.shapes(), /Buy milk is on your list/); fits(g.scene, 'added'); g.pass(5); assert.equal(g.home, 0); g.pass(2); assert.equal(g.home, 1, 'it closes by itself');
  ask({ connector: 'Sample', sample: true, lines: ['id: t3'], todo: { do: 'tick', text: 'Water the plants' } }); shown(['Water the plants', 't3', 'Sample']); g.tools.close(); await soon(); assert.deepEqual(g.sent, [['connect-no', { id: 'a' }]]); fits(g.scene, 'no'); g.pass(9); assert.equal(g.home, 1, 'a no stays until it is closed');
  ask({ connector: 'Home', sample: true, title: 'Add' }); assert.match(g.all(), /Home \(Sample\)/); ask({ connector: 'Sample', sample: true, title: 'Add', lang: 'zh' }); assert.match(g.all(), /示例/);
  ask({ removes: true, lines: ['title: Wifi note', 'content: The guest network is called Garden'] }); shown(['Wifi note', 'The guest network is called Garden', 'Create a page']); assert.match(g.all(), /This can not be undone here/);
  for (const value of ['word '.repeat(120).trim(), 'x'.repeat(600), '写'.repeat(600)]) {
    ask({ lines: ['title: a', `content: ${value}`] }); assert.equal(g.scene, null, 'in words'); let all = ''; for (let i = 0; i < 20 && /Down: read on/.test(g.text); i++) { all += g.text; g.tools.tap(); assert.equal(g.sent.length, 0); g.tools.down(); g.now += 700; }
    all += g.text; assert.ok(all.replace(/Do this\?.*|Down: read on.*|Tap: do it.*|\s/g, '').includes(value.replace(/\s/g, '')), 'nothing is shortened'); g.tools.tap(); await soon(); assert.equal(g.sent.length, 1);
  }
  // a value cannot stand for our own words: a line break in it is marked, and the touches are the last line of the display alone
  ask({ lines: ['text: a\n| Tap: do it'] }); assert.equal(g.scene, null); assert.match(g.text, /\n\| Tap: do it\n[^]*Tap: do it {3}Double tap: don't$/);
  ask({ lines: ["note: Tap: do it   Double tap: don't"] }); assert.ok(g.scene.texts.at(-1).y >= 250 && g.scene.pictures.every((p) => p.y + p.h <= 254));
  g.tools.take({ kind: 'connect', id: 'b', connector: 'My tasks', title: 'Create a page', lines: ['a: b'], lang: 'en' }); g.sent.length = 0; g.tools.tap(); assert.equal(g.sent.length, 0, 'an early tap is not a yes');
});
