// Paper Kites: a sentence puts a kite up, the highest is who to chase, a tap reels one in with a way back.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { open, codeOf } from './fixtures/glassapp.mjs';

const at = new Date(2026, 11, 22, 17, 0), DAY = 86400000;                // a Tuesday
const day = (y, m, d) => +new Date(y, m - 1, d);
const kite = (name, what, ago, due = 0) => ({ name, what, made: +at - ago * DAY, due });
const some = () => [kite('Leo', 'keys', 1), kite('Sam', 'budget', 6, day(2026, 12, 20)), kite('Ana', 'slides', 3)];
const names = (a) => a.kept.kites.map((k) => k.name);
/** said() as CanUEven calls it: on an app that was just read, with the sentence. */
function said(words, kept) {
  let read;
  vm.runInNewContext(codeOf('paper-kites'), { app: (x) => { read = x; }, setTimeout, Date });
  const g = { lang: 'en', now: () => new Date(at), save: (k, v) => { kept[k] = JSON.parse(JSON.stringify(v)); }, load: (k, o) => (kept[k] ? structuredClone(kept[k]) : o), draw() {}, remind() {} };
  return read.said(g, words, { ask: false });
}

test('the first screen is a marked example that is not kept, with what to say', async () => {
  for (const [lang, mark] of [['en', 'EXAMPLE'], ['zh', '示例']]) {
    const a = open('paper-kites', { lang, at }); await a.start();
    assert.ok(a.screen.shapes.some((s) => s.text === mark)); assert.match(a.text, lang === 'en' ? /Sam owes me/ : /小王/); assert.equal(a.kept.kites, undefined);
  }
});

test('said once: a kite with who, what and the day, and a way to take it back', async () => {
  const a = open('paper-kites', { at, says: ['Sam owes me the budget by Thursday'] }); await a.start(); await a.tap();
  assert.deepEqual(a.kept.kites, [{ name: 'Sam', what: 'budget', made: +at, due: day(2026, 12, 24), look: 0 }]); assert.match(a.text, /New kite[\s\S]*Sam: budget, due Thu/);
  assert.equal(a.reminders.length, 1); await a.down(); assert.deepEqual(a.kept.kites, []); assert.equal(a.reminders.length, 0);
});

test('other ways of saying it, in both languages, with days in words and digits', async () => {
  const ways = [['I am waiting on Priya for the photos in three days', 'Priya', 'photos', day(2026, 12, 25)], ['the signed form from the landlord', 'Landlord', 'signed form', 0], ['Tom will send me twelve pictures tomorrow', 'Tom', 'twelve pictures', day(2026, 12, 23)],
    ['小王周四前要给我预算', '小王', '预算', day(2026, 12, 24)], ['小李欠我二十块钱', '小李', '二十块钱', 0], ['我在等阿强的报价，三天内', '阿强', '报价', day(2026, 12, 25)], ['老赵应该下周一给我合同', '老赵', '合同', day(2026, 12, 28)]];
  for (const [text, name, what, due] of ways) {
    const a = open('paper-kites', { at, says: [text] }); await a.start(); await a.tap();
    assert.deepEqual(a.kept.kites?.map((k) => [k.name, k.what, k.due]), [[name, what, due]], text);
  }
});

test('the highest kite is who to chase; a swipe moves, a tap reels in, a swipe down lets it fly again', async () => {
  const a = open('paper-kites', { at, kept: { kites: some() } }); await a.start();
  assert.match(a.text, /Chase Sam/); assert.match(a.text, /2 days late/);
  await a.down(); await a.tap(); assert.match(a.text, /Reeling in/); assert.deepEqual(names(a), ['Leo', 'Ana']);
  await a.wait(0.05); assert.match(a.text, /Arrived![\s\S]*Sam: budget[\s\S]*flew 6 days\. 2 still flying/);
  await a.down(); assert.deepEqual(names(a).sort(), ['Ana', 'Leo', 'Sam']); assert.match(a.text, /Tap: it arrived/);
});

test('nothing heard and nothing understood are said, and nothing is kept', async () => {
  const a = open('paper-kites', { at, says: ['', 'what a lovely day'] }); await a.start();
  await a.tap(); assert.match(a.text, /did not hear anything[\s\S]*try again/);
  await a.tap(); assert.match(a.text, /could not tell[\s\S]*what a lovely day/); assert.equal(a.kept.kites, undefined);
});

test('with no app open: it adds, reels in only a kite that is there, and leaves other talk alone', async () => {
  const kept = { kites: some() };
  assert.equal(said('Mum owes me a recipe', kept), true); assert.equal(kept.kites.length, 4);
  assert.equal(said('Bob sent me the budget', kept), false);
  assert.equal(said('Sam sent me a photo of his dog', kept), false);
  assert.equal(said('Sam sent me the budget', kept), true); assert.equal(kept.kites.length, 3);
  for (const words of ['who owes me money', 'nobody owes me anything', 'I am waiting for the bus for an hour', '谁欠我钱']) assert.equal(said(words, kept), false, words);
  assert.equal(kept.kites.length, 3);
});

test('damaged data still draws a sky, and only sound kites are kept', async () => {
  for (const bad of ['x', 7, { a: 1 }, [null, { name: 'A' }, { name: 'B', what: 'c', made: 'no' }], Array.from({ length: 500 }, (_, i) => ({ name: `Name ${i}`, what: 'a very long thing '.repeat(20), made: 0, due: 1 }))]) {
    const a = open('paper-kites', { at, kept: { kites: bad } }); await a.start(); await a.down(); await a.tap(); await a.wait(0.05); assert.ok(a.screen.shapes.length > 3);
    if (a.kept.kites !== bad) assert.ok(a.kept.kites.length <= 20);
  }
});

test('the picture holds still within a minute', async () => {
  const a = open('paper-kites', { at, kept: { kites: some() } }); await a.start();
  const seen = new Set(); for (let i = 0; i < 20; i += 1) { await a.wait(1 / 60); seen.add(JSON.stringify(a.screen.shapes)); }
  assert.equal(seen.size, 1);
});


test('a doubt, a question or an ordinal is not read as a person or a day', async () => {
  const { understand } = open('paper-kites', { inside: ['understand'] }).inside;
  for (const words of ['Sam no longer owes me the budget', 'If Sam owes me money', 'Sam owes me what', '小王不欠我钱', '小王欠我钱吗']) assert.equal(understand(words, at), null, words);
  for (const words of ['Sam has sent me the budget', 'Sam just sent me the budget', '小王已经把预算发给我了']) assert.match(understand(words, at).name, /^(Sam|小王)$/, words);
  assert.deepEqual(['Sam owes me the 1st draft', 'Sam owes me the report on the 2nd floor'].map((s) => understand(s, at).due), [0, 0]);
  assert.equal(new Date(understand('Sam owes me the form by the 28th please', at).due).getDate(), 28);
});

test('a second thing from the same person gets its own kite, and the right one is reeled in', () => {
  const kept = { kites: [kite('Sam', 'Q3 report', 2)] };
  assert.equal(said('Sam owes me the Q4 report', kept), true); assert.equal(kept.kites.length, 2);
  assert.equal(said('Sam sent me the Q4 report', kept), true); assert.deepEqual(kept.kites.map((k) => k.what), ['Q3 report']);
});

test('long names fit the line, and sound kites behind damaged ones are not lost', async () => {
  const a = open('paper-kites', { at, kept: { kites: [...Array(250).fill(null), kite('长'.repeat(24), '很长的东西'.repeat(16), 2)] } });
  await a.start(); await a.down(); await a.down(); await a.down(); assert.match(a.text, /长长/);
});

test('a day that is over is understood: "by yesterday" is late, "yesterday" alone is how long it has been', async () => {
  const a = open('paper-kites', { at, says: ['Priya promised me the holiday photos by yesterday'] }); await a.start(); await a.tap();
  assert.deepEqual(a.kept.kites.map((k) => [k.what, k.due, k.made]), [['holiday photos', day(2026, 12, 21), +at]]); assert.match(a.text, /1 day late/); assert.equal(a.reminders.length, 0);
  const { understand } = open('paper-kites', { inside: ['understand'] }).inside;
  for (const [words, what, due, since] of [['Sam owes me the form since last Monday', 'form', 0, 21], ['Sam owes me the keys two days ago', 'keys', 0, 20], ['Sam owes me the budget, it was due yesterday', 'budget', 21, 0], ['小李本该昨天给我照片', '照片', 21, 0], ['小王上周五前要给我预算', '预算', 18, 0], ['小王3天前就欠我二十块', '二十块', 0, 19]]) {
    const u = understand(words, at), date = (t) => (t ? new Date(t).getDate() : 0);
    assert.deepEqual([u.what, date(u.due), date(u.since)], [what, due, since], words);
  }
});

const tagsOf = (a) => a.screen.shapes.filter((s) => s.box).map((s) => s.box);
test('the words have their own room: no name tag and no string reaches into them', async () => {
  for (const kept of [{ kites: [kite('Sam', '$20', 0), kite('Priya', 'photos', 0), kite('Tom', '$20', 0)] }, { kites: some() }, {}]) {
    for (const swipes of [0, 1, 2, 3]) {
      const a = open('paper-kites', { at, kept }); await a.start(); for (let i = 0; i < swipes; i += 1) await a.down();
      for (const [, y, , h] of tagsOf(a)) assert.ok(y + h <= 190, `a tag down to ${y + h}`);
      // a string is down to the words' height only near the hand
      for (const s of a.screen.shapes.filter((x) => x.path && x.path[0] === 46 && x.path[1] === 230)) s.path.forEach((v, i) => { if (i % 2 && v > 186) assert.ok(s.path[i - 1] < 220, String(s.path)); });
    }
  }
});

test('on the first day the kites are told apart by shape, size and height', async () => {
  const a = open('paper-kites', { at, says: ['Sam owes me the budget', 'Priya owes me photos', 'Tom owes me twenty dollars'] }); await a.start();
  for (let i = 0; i < 3; i += 1) { await a.tap(); await a.wait(0.05); await a.tap(); }
  const kites = a.screen.shapes.filter((s) => s.group);
  assert.equal(new Set(kites.map((k) => JSON.stringify(k.group))).size, 3); assert.equal(new Set(kites.map((k) => k.scale)).size, 3);
  const ys = kites.map((k) => k.at[1]).sort((x, y) => x - y); assert.ok(ys[1] - ys[0] >= 12 && ys[2] - ys[1] >= 12, String(ys));
});

test('a kite that is already up: nothing is written, so there is nothing to undo or take back', async () => {
  const kept = { kites: some() }, saves = [];
  let read;
  vm.runInNewContext(codeOf('paper-kites'), { app: (x) => { read = x; }, setTimeout, Date });
  const g = { lang: 'en', now: () => new Date(at), save: (k) => saves.push(k), load: (k, o) => structuredClone(kept[k] ?? o), draw() {}, remind: () => saves.push('remind') };
  assert.equal(read.said(g, 'Sam owes me the budget', { ask: false }), true); assert.deepEqual(saves, []);
  for (const [lang, words, shown, bottom] of [['en', 'Sam owes me the budget', /Already flying/, 'Tap: the sky'], ['zh', '小王欠我预算', /已经在飞/, '轻点：看天空']]) {
    const a = open('paper-kites', { lang, at, says: [words], kept: { kites: [kite(lang === 'en' ? 'Sam' : '小王', lang === 'en' ? 'budget' : '预算', 2)] } });
    await a.start(); await a.tap(); assert.match(a.text, shown); assert.equal(a.screen.bottom, bottom);
  }
});

test('a new day for a kite that is up is said as that', async () => {
  const a = open('paper-kites', { at, says: ['Sam owes me the budget by Friday'], kept: { kites: [kite('Sam', 'budget', 2)] } });
  await a.start(); await a.tap(); assert.match(a.text, /New day[\s\S]*Sam: budget, due Fri/); assert.equal(a.kept.kites.length, 1); assert.equal(a.screen.bottom, 'Tap: the sky');
});

/** Does the line from a to b touch the box? */
function touches([ax, ay], [bx, by], [x, y, w, h]) {
  for (let i = 0; i <= 200; i += 1) { const px = ax + ((bx - ax) * i) / 200, py = ay + ((by - ay) * i) / 200; if (px >= x && px <= x + w && py >= y && py <= y + h) return true; }
  return false;
}
test('no string crosses a name, and no kite covers one, however many kites', async () => {
  const many = (n) => Array.from({ length: n }, (_, i) => kite(['Sam', 'Priya', 'Grandmother', 'Leo'][i % 4] + (i > 3 ? i : ''), `thing ${i}`, (i * 7) % 11, i % 3 ? 0 : day(2026, 12, 18 + (i % 9))));
  for (const kept of [{}, ...[1, 2, 3, 4, 5, 6, 7, 12, 20].map((n) => ({ kites: many(n) })), { kites: [kite('Sam', 'a', 0), kite('Priya', 'b', 9), kite('Tom', 'c', 1), kite('Ana', 'd', 30)] }]) {
    for (let swipes = 0; swipes < 8; swipes += 1) {
      const a = open('paper-kites', { at, kept: structuredClone(kept) }); await a.start(); await a.many('down', swipes);
      // the faint arcs are wind, far behind the names
      const lines = a.screen.shapes.filter((s) => s.path?.[0] === 46 && s.path[1] === 230);
      const last = a.screen.shapes.findLastIndex((s) => s.group);
      assert.ok(a.screen.shapes.every((s, i) => !s.box || i > last));
      for (const box of tagsOf(a)) {
        assert.ok(box[1] >= 0);
        for (const s of lines) for (let i = 0; i + 3 < s.path.length; i += 2) assert.ok(!touches(s.path.slice(i, i + 2), s.path.slice(i + 2, i + 4), box), `${kept.kites?.length ?? 0} kites, ${swipes}: ${s.path} over ${box}`);
      }
    }
  }
});
