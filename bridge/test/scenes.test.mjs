// The drawn screens of the list, the steps, the quiz, a talk and Help (glasses/scenes.js, pick.js), without
// painting them: they fit on the display, take no more than the glasses allow, and leave nothing out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listScene, stepScene, questionScene, answerScene, scoreScene, talkScene } from '../glasses/scenes.js';
import { pickOne } from '../glasses/pick.js';
import { pieces } from '../glasses/display.js';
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
    fits(answerScene({ head: 'Question 1/5', right: false, lines: ['Not quite. It is:', w, '', w], keys, page: 'a', words: [] }), note);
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
