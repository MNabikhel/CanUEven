// Where the steps begin (papers/cut.mjs). The promise: what is shown is cut from the paper, word for word, in its
// order, and nothing of the part asked for is left out. Held on every made-up paper and on thousands of mixed ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PAPERS } from './fixtures/instructions.mjs';
import { cutSteps, cutAt, sectionsOf, unitsOf } from '../papers/cut.mjs';

/** Every character but spaces, without the mark at the head of a line (a mark is shown as the number of the step). */
const bare = (s) => String(s).split(/[\n\f]/).map((l) => l.trim().replace(/^(?:(?:step|stage)\s+\d+\s*[.:)\-–—]?|第\s*[0-9一二三四五六七八九十]+\s*步\s*[:：.、]?|[（(]\s*[0-9一二三四五六七八九十]+\s*[）)]|[0-9一二三四五六七八九十]{1,3}\s*(?:[.)、．]|\s)|[•☐☑☒●▪◦■□✓✔‣*–—-])\s*/iu, '')).join('').replace(/\s+/g, '');
const pieces = (cut) => [cut.title, cut.before, ...cut.steps.map((s) => (s.repeats ? s.text.replace(`${s.repeats}\n`, '') : s.text)), cut.after];
const whole = (cut) => pieces(cut).map(bare).join('');

/** Nothing added, nothing out of order; and only a line a page repeats, or a page number, may be missing. */
function held(text, range, cut, label) {
  const part = text.slice(range.from, range.to), want = bare(part), got = whole(cut);
  if (!part.includes('\f')) { assert.equal(got, want, label); return; }
  const lines = part.split(/[\n\f]/).map(bare).filter(Boolean), seen = new Set();
  let at = 0;
  for (const line of lines) {
    if (got.startsWith(line, at)) at += line.length;
    else assert.ok(seen.has(line) || /^(?:page\d+(?:of\d+)?|第\d+[页頁](?:共\d+[页頁])?)$/i.test(line), `${label}: lost "${line}"`);
    seen.add(line);
  }
  assert.equal(at, got.length, `${label}: something that is not there`);
}

const parts = (p) => (p.section ? sectionsOf(p.text).filter((s) => s.head === p.section) : [{ from: 0, to: p.text.length }]);

test('every made-up paper: the steps as expected, or not sure where nobody can tell', () => {
  for (const p of PAPERS) {
    const [range] = parts(p); assert.ok(range, `${p.name}: no part "${p.section}"`);
    const cut = cutSteps(p.text, range);
    if (p.steps === null) { assert.equal(cut.sure && cut.steps.length > 0, false, p.name); continue; }
    assert.equal(cut.sure, true, p.name);
    assert.equal(cut.how, p.how, p.name);
    assert.equal(cut.steps.length, p.steps.length, p.name);
    p.steps.forEach((step, i) => assert.ok(bare(cut.steps[i].text).includes(bare(step)), `${p.name} ${i + 1}: ${cut.steps[i].text}`));
    assert.deepEqual(cut.steps.map((s) => s.n), p.steps.map((_, i) => i + 1), p.name);
  }
});

test('every made-up paper and every part of it: word for word, in order, nothing left out', () => {
  for (const p of PAPERS) for (const s of sectionsOf(p.text)) held(p.text, s, cutSteps(p.text, s), `${p.name} "${s.head}"`);
});

test('a warning stands with its step', () => {
  for (const p of PAPERS.filter((q) => q.warnings?.length)) {
    const cut = cutSteps(p.text, parts(p)[0]), flat = (s) => s.replace(/\s+/g, '');
    for (const { text, with: beside } of p.warnings) {
      const where = beside.flatMap((n) => [cut.steps[n - 1].text, ...(n === 1 ? [cut.before] : []), ...(n === cut.steps.length ? [cut.after] : [])]);
      assert.ok(where.some((w) => flat(w).includes(flat(text))), `${p.name}: ${text}`);
    }
  }
});

test('a mark is taken off only when it says the number that is shown', () => {
  const cut = cutSteps('Fryer\n\n1. Switch it off.\n2. Wait an hour.\n4. Open the tap.');
  assert.deepEqual(cut.steps.map((s) => [s.n, s.text]), [[1, 'Switch it off.'], [2, 'Wait an hour.'], [3, '4. Open the tap.']]);
});

const LINES = ['1. Open the door.', '2. Lock it', '3) Check the till.', '10. minutes, not longer.', '2.5 bar at most', 'Step 4: Press stop.', '第一步：关门。', '二、锁门', '（1）擦干', '注意：很烫。', '把门锁两圈',
  '• Count the money', '  • small ones', '- Close the window', '☐ Plug it in', 'Warning: hot.', 'Never touch it.', 'Closing the shop', 'You need:', 'a) a cloth', 'The tenant pays the rent.', 'Alarm code: 4471',
  'First wash it, then dry it, then put it away.', 'Then stop.', '首先关灯，然后锁门，最后离开。', 'Put it back', 'Turn off the lamp', 'https://example.com/a/very/long/address', 'No.   What to do   When', '1   Sweep the floor   21:30', '', '', ''];
/** The same numbers every run. */
const dice = (seed) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

test('thousands of mixed papers: word for word, in order, nothing left out', () => {
  const roll = dice(4471), one = (list) => list[Math.floor(roll() * list.length)];
  for (let n = 0; n < 4000; n++) {
    const paged = n % 4 === 0, text = Array.from({ length: 1 + Math.floor(roll() * 14) }, () => (paged && roll() < 0.12 ? `Page ${1 + Math.floor(roll() * 3)} of 3\n\f${one(LINES)}` : one(LINES))).join('\n');
    for (const s of sectionsOf(text)) {
      const cut = cutSteps(text, s);
      held(text, s, cut, JSON.stringify(text.slice(s.from, s.to)));
      cut.steps.forEach((step, i) => assert.equal(step.n, i + 1));
    }
  }
});

test('where a model says the steps begin: the words are still the paper\'s own, and nonsense is refused', () => {
  const roll = dice(1911);
  for (const p of PAPERS) {
    const range = { from: 0, to: p.text.length }, units = unitsOf(p.text, range), starts = units.map((_, i) => i).filter(() => roll() < 0.4);
    units.forEach((u) => assert.ok(p.text.slice(u.from, u.to).trim().length > 0));
    const cut = cutAt(p.text, range, starts);
    if (starts.length < 2) { assert.equal(cut, null); continue; }
    held(p.text, range, cut, p.name);
  }
  const text = 'Lock the door. Count the till.\nSet the alarm.';
  for (const starts of [null, [], [0], [1, 1], [1, 0], [0, 9], [0, 1.5], [-1, 1]]) assert.equal(cutAt(text, { from: 0, to: text.length }, starts), null, String(starts));
});

// ---- papers written after the cutter, to catch it out ------------------------------------------
const texts = (cut) => cut.steps.map((s) => s.text);
test('a line that a page says again is not taken for the header of the page', () => {
  for (const text of ['Kneading\n\nAdd the flour.\nKnead the dough.\nCover the bowl.\n\fWait an hour.\nPunch it down.\nKnead the dough.\nCover the bowl.\n\fShape the loaves.\nBake for 30 minutes.\nKnead the dough.',
    'Sauna\n\n1. Open the vent.\nCheck the gauge.\n\fCheck the gauge.\n2. Close the vent.\n3. Leave.', 'Fryer\n\n1. Switch it off.\nNever add water.\n\fNever add water.\n2. Drain it.\n3. Wipe it.']) {
    const all = whole(cutSteps(text));
    assert.equal(all, bare(text), text);
  }
  const headed = cutSteps('Marigold Bakery\n\n1. Lock the door.\n2. Count the till.\n\fMarigold Bakery\n3. Set the alarm.\n4. Leave.');
  assert.deepEqual(texts(headed), ['Lock the door.', 'Count the till.', 'Set the alarm.', 'Leave.'], 'the header is still left out');
});

test('two things to do are two steps, and a heading is no step', () => {
  assert.deepEqual(texts(cutSteps('Things\n\nCall the plumber\nBuy printer paper\nBook the van\nPay the water bill')), ['Call the plumber', 'Buy printer paper', 'Book the van', 'Pay the water bill']);
  for (const head of ['开店步骤', '开店清单', 'Opening checklist']) {
    const cut = cutSteps(`${head}\n打开卷帘门\n开灯\n把收银机的钱数一遍\n打开音乐`);
    assert.deepEqual([cut.title, cut.steps.length], [head, 4], head);
  }
});

test('"first" and "then" inside a phrase begin no step', () => {
  for (const text of ['Start up\n\nTurn the key. Check the first light, then press start, then wait for the hum. Finally close the lid.',
    'Proofing\n\nFirst mix the dough. Wait until it doubles, by then the oven is hot. Then bake it. Finally cool it.']) {
    const cut = cutSteps(text);
    for (const s of cut.steps) assert.doesNotMatch(s.text, /(?:\bthe|\bby)$|^(?:first light|then the oven)/i, s.text);
    assert.equal(whole(cut), bare(text));
  }
  const van = cutSteps('Van\n\nOpen the back. Put the boxes on the left, then the sacks. Then shut the doors. Finally lock the van.');
  assert.match(van.steps[0].text, /^Open the back\./, 'what is done before the first "then" is a step, not an introduction');
});

test('a story in Chinese is no list of steps, and boxes to tick are one', () => {
  assert.equal(cutSteps('我的周末\n\n早上先去了市场，然后见了朋友，接着看了电影，最后回家睡觉。').sure, false);
  assert.equal(cutSteps('泡茶\n\n先把水烧开，然后放两克茶叶，接着倒入热水，最后等三分钟。').sure, true);
  const bins = cutSteps('Bin day\n\n☐ Green bin out\n☐ Glass box out\n☐ Lock the gate');
  assert.deepEqual([bins.sure, bins.steps.length], [true, 3]);
});
