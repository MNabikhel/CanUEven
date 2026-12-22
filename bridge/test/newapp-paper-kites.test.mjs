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
  assert.deepEqual(a.kept.kites, [{ name: 'Sam', what: 'budget', made: +at, due: day(2026, 12, 24) }]); assert.match(a.text, /New kite[\s\S]*Sam: budget, due Thu/);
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
