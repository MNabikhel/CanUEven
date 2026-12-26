// "Take it along": which picture a pasted text gets (glasses/along-kind.js), and how it is drawn (glasses/along-shapes.js).
// The 150 pastes of fixtures/along-pastes.json are made up, and were written from the rules alone, without seeing the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kindOf, wholeOf, tidy, looksSecret, valueIn, LONGEST } from '../glasses/along-kind.js';
import { cardOf, shapesOf, pagesOf, linesFor } from '../glasses/along-shapes.js';
import { L } from '../glasses/lens.js';

const PASTES = JSON.parse(fs.readFileSync(new URL('./fixtures/along-pastes.json', import.meta.url), 'utf8'));
const screens = (text, more = {}) => { const card = cardOf(text, more.asText); return { card, all: Array.from({ length: card.screens }, (_, screen) => shapesOf(card, { screen, ...more })) }; };
const bare = (s) => s.replace(/\s+/g, '');

test('150 pastes: no character is lost or changed, and nearly all get the picture that was meant; the others are texts', () => {
  assert.equal(PASTES.length, 150);
  let right = 0; const other = [];
  for (const { text, expect } of PASTES) {
    for (const got of [kindOf(text), kindOf(text, { asText: true }), cardOf(text)]) assert.equal(wholeOf(got), tidy(text), text);
    const { kind } = kindOf(text);
    if (kind === expect) right++; else { other.push(`${expect} -> ${kind}: ${text.slice(0, 60)}`); assert.equal(kind, 'text', `another picture than the one that was meant: ${text}`); }
  }
  assert.ok(right >= 143, `${right} of 150\n${other.join('\n')}`);
});

test('every character of a text can be reached on the glasses, whatever its picture', () => {
  for (const { text } of PASTES) {
    const { card, all } = screens(text), shown = bare(all.flatMap((s) => s.words.slice(1, -1)).join(''));
    if (card.kind === 'text') assert.equal(shown, bare(tidy(text)), text);
    // each word stands on one of the screens (a list and a table show some of them twice)
    else for (const word of (card.kind === 'list' ? card.parts.items.map((i) => i.text).join(' ') : tidy(text)).split(/\s+/)) assert.ok(shown.includes(bare(word)), `${word} of ${text}`);
  }
});

test('the pictures use the sizes, edges and lights of lens.js, and nothing is wider than the display or on top of the lowest line', () => {
  const lefts = [L.left, L.mark, L.left - L.ink.hero], lights = [L.on, L.quiet, L.track], long = ['word '.repeat(700), '很长的一行字'.repeat(300), 'x'.repeat(LONGEST), 'A\tB\n'.repeat(5), `- ${'milk and '.repeat(20)}\n- eggs`];
  for (const text of [...PASTES.map((p) => p.text), ...long]) for (const lang of ['en', 'zh', 'zh-Hant']) for (const of of [1, 7]) {
    for (const s of screens(text, { lang, at: of - 1, of }).all) {
      assert.ok(s.bottom && s.words.length > 2);
      for (const one of s.shapes) {
        const why = `${text.slice(0, 60)} ${JSON.stringify(one)}`;
        for (const light of [one.light, one.line, one.fill]) if (light !== undefined) assert.ok(lights.includes(light), why);
        if (one.text === undefined) continue;
        assert.ok(Object.values(L.size).includes(one.size), why);
        assert.ok(one.align === 'right' ? one.at[0] === L.right : lefts.includes(one.at[0]), why);
        assert.ok(one.at[1] + one.size / 2 <= L.last + 2, why);
        assert.ok(!/…|\.\.\.$/.test(one.text) || /…|\.\.\./.test(text), `cut off: ${why}`);
      }
    }
  }
});

test('a number stands large with its words small; what is not surely one is a text', () => {
  assert.deepEqual(valueIn('Door code: 0815#'), { pre: 'Door code: ', number: '0815#', post: '' });
  const large = (text) => { const { card, all } = screens(text); return card.kind === 'number' ? all[0].shapes.reduce((a, b) => ((b.size ?? 0) > a.size ? b : a), { size: 0 }) : null; };
  assert.deepEqual([large('B2.14').text, large('B2.14').size], ['B2.14', L.size.hero]);
  assert.ok(large('€ 1.234,56').size >= L.size.number);
  for (const text of ['Call me at 5 or 6', '12 Garden Road', '=SUM(B2:B14)', '<b>42</b>', 'const a = 42', 'https://example.com/42', 'see 12.5.']) assert.equal(kindOf(text).kind, 'text', text);
});

test('names with values, lists and tabs: the table keeps each row, a list its lines', () => {
  const rows = kindOf('North\t1,250.00\nSouth\t(310.50)\nWest\t€ 49,-').parts.rows;
  assert.deepEqual(rows.map((r) => [r.name, r.value]), [['North', '1,250.00'], ['South', '(310.50)'], ['West', '€ 49,-']]);
  const { card, all } = screens('Room: B2.14\nCode: 0815'); assert.equal(card.screens, 3); assert.ok(all[1].shapes.some((s) => s.text === 'B2.14' && s.size === L.size.hero), 'a tap makes one row large');
  const list = cardOf('- milk\n- eggs\n- bread'); assert.equal(list.kind, 'list');
  assert.match(shapesOf(list, { screen: 1, ticked: [0] }).words.join('\n'), /Line 2\/3[\s\S]*eggs/);
  assert.equal(kindOf('North\t1\t2\nSouth\t3\t4').kind, 'text', 'three columns are no pairs');
});

test('a long text has pages with a count, a short one is large, and a line never loses the end of a word', () => {
  assert.equal(pagesOf('Hello').length, 1); assert.equal(pagesOf('Hello')[0].size, L.size.hero);
  const { all } = screens('one two three four five '.repeat(60)); assert.ok(all.length > 2); assert.match(all[1].words[0], new RegExp(`Page 2/${all.length}`));
  for (const s of ['x'.repeat(500), 'ein sehr langes Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen hier', '👩‍👩‍👧‍👦'.repeat(40)]) assert.equal(bare(linesFor(s, L.size.text).join('')), bare(s));
  assert.equal(kindOf('  \n\t\n').parts.text, '');
});

test('what looks like a password or a key is known, and a code for a door is none', () => {
  for (const s of ['Tr0ub4dor&3', 'correct-Horse7!battery', `sk-${'a1B2'.repeat(6)}`, `ghp_${'x7'.repeat(12)}`, 'password: hunter2!', '密码：a7$kk29x', 'aB3dE5fG7hJ9kL1mN3pQ', '-----BEGIN PRIVATE KEY-----\nabc']) assert.equal(looksSecret(s), true, s);
  for (const s of ['0815#', 'Door code 4711', 'B2.14', '+49 30 23125 014', 'Tuesday 14:30', 'https://example.com/a?b=C3', 'report_v2.pdf', '=SUM(B2:B14)', 'you@example.com', '订单 88231', '2026-12-26', 'Password: monkeybars']) assert.equal(looksSecret(s), false, s);
});
