// "Take it along": which picture a pasted text gets (glasses/along-kind.js), and how it is drawn (glasses/along-shapes.js).
// The 150 pastes of fixtures/along-pastes.json and the 100 each of along-pastes-2.json and along-pastes-3.json are made up, and were written from the rules
// alone, without seeing the code. The code was then made better with both: a paste nobody has seen does a little worse.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kindOf, wholeOf, tidy, looksSecret, valueIn, LONGEST } from '../glasses/along-kind.js';
import { cardOf, shapesOf, pagesOf, linesFor } from '../glasses/along-shapes.js';
import { L } from '../glasses/lens.js';
import { paint, codeWide } from '../glasses/paint.js';

const [FIRST, SECOND, THIRD] = ['along-pastes', 'along-pastes-2', 'along-pastes-3'].map((name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))), PASTES = [...FIRST, ...SECOND, ...THIRD];
const screens = (text, more = {}) => { const card = cardOf(text, more.asText); return { card, all: Array.from({ length: card.screens }, (_, screen) => shapesOf(card, { screen, ...more })) }; };
const bare = (s) => s.replace(/\s+/g, '');

test('350 pastes: no character is lost or changed, and nearly all get the picture that was meant; the others are texts', () => {
  for (const [pastes, all, most] of [[FIRST, 150, 143], [SECOND, 100, 90], [THIRD, 100, 75]]) {
    assert.equal(pastes.length, all);
    let right = 0; const other = [];
    for (const { text, expect } of pastes) {
      for (const got of [kindOf(text), kindOf(text, { asText: true }), cardOf(text)]) assert.equal(wholeOf(got), tidy(text), text);
      const { kind } = kindOf(text);
      if (kind === expect) right++; else { other.push(`${expect} -> ${kind}: ${text.slice(0, 60)}`); assert.equal(kind, 'text', `another picture than the one that was meant: ${text}`); }
    }
    assert.ok(right >= most, `${right} of ${all}\n${other.join('\n')}`);
  }
});

test('every character of a text can be reached on the glasses, whatever its picture', () => {
  for (const { text } of PASTES) {
    const { card, all } = screens(text), shown = bare(all.flatMap((s) => s.words.slice(1, -1)).join(''));
    if (card.pages?.[0].cells) {                                             // a table: each cell is painted, in order; the heading once more on the pages after the first
      const painted = all.map((s) => s.shapes.slice(card.screens > 1 ? 2 : 1).map((x) => x.text)), wanted = tidy(text).split(/[\n\t]/).map((c) => c.trim()).filter(Boolean), head = card.pages.length > 1 ? wanted.filter((c) => painted[1].includes(c) && painted[0].includes(c)) : [];
      assert.deepEqual(painted.flatMap((p, i) => (i && head.length && head.every((c, k) => p[k] === c) ? p.slice(head.length) : p)), wanted, text);
    } else if (card.kind === 'text') assert.equal(shown, bare(tidy(text)), text);
    // each word stands on one of the screens (a list and a table show some of them twice)
    else for (const word of (card.kind === 'list' ? `${card.parts.head} ` + card.parts.items.map((i) => i.text).join(' ') : tidy(text)).split(/\s+/)) assert.ok(shown.includes(bare(word)), `${word} of ${text}`);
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
        assert.ok(/\t[^\n]*\t/.test(text) ? one.at[0] >= L.left - L.ink.hero && one.at[0] <= L.right : one.align === 'right' ? one.at[0] === L.right : lefts.includes(one.at[0]), why);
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
  for (const s of ['Tr0ub4dor&3', 'correct-Horse7!battery', `sk-${'a1B2'.repeat(6)}`, `ghp_${'x7'.repeat(12)}`, 'password: hunter2!', '密码：a7$kk29x', 'aB3dE5fG7hJ9kL1mN3pQ', '-----BEGIN PRIVATE KEY-----\nabc', '-----BEGIN PGP PRIVATE KEY BLOCK-----', 'Password: monkeybars', 'Wi-Fi password: my dog rex 2019', 'Mein Passwort lautet Sommer2026!', 'user: bob\npassword: Rex2019 (guests)', 'PW: Summer2026!', '(sk-made-up-abcdef)', 'Bearer abcdefghijklmnop1234', 'https://user:Passw0rd@host.example/', '0123456789abcdef'.repeat(2), Array(8).fill('123456').join('-'), `wJ4lrX/${'aB3+dE5f'.repeat(4)}`]) assert.equal(looksSecret(s), true, s);
  for (const s of ['0815#', 'Door code 4711', 'B2.14', '+49 30 23125 014', 'Tuesday 14:30', 'https://example.com/a?b=C3', 'report_v2.pdf', '=SUM(B2:B14)', 'you@example.com', '订单 88231', '2026-12-26', '密码：4711', '门禁密码是 0358', 'password reset: Tuesday', 'B2.14#4711', 'C3.12*4711#', '#ORD20260417', 'INV#20260417', 'B12@14:30', 'Türcode:4711#']) assert.equal(looksSecret(s), false, s);
});

test('a heading stays with its list, a code is found in its sentence, and other line ends are line ends', () => {
  const list = kindOf('To bring:\n- Photo ID\n- Contract'); assert.equal(list.kind, 'list'); assert.equal(list.parts.head, 'To bring:'); assert.equal(list.parts.items.length, 2);
  for (const n of [0, 1]) assert.ok(shapesOf(cardOf('To bring:\n- Photo ID\n- Contract'), { screen: n }).shapes.some((s) => s.text === 'To bring:' && s.light === L.quiet), 'the heading is quiet above it');
  assert.equal(kindOf('Dear all,\n- one\n- two').kind, 'text'); assert.equal(kindOf('Notes\n\nWe met at noon\nIt was fine\nThey are happy').kind, 'text');
  assert.deepEqual(valueIn('Your code is 730518. Do not share it with anyone.'), { pre: 'Your code is ', number: '730518', post: '. Do not share it with anyone.' }); assert.equal(valueIn('验证码：４８２９１６').number, '４８２９１６', 'shown as it came'); assert.equal(valueIn('会议室：B座1207').number, 'B座1207');
  for (const text of ['Your code 4711 is no longer valid.', 'The code is 4711 or 4712.', 'x = f(3)\ny = [1]']) assert.equal(kindOf(text).kind, 'text', text);
  assert.equal(tidy('Room 4.12\u000bDoor 4711'), 'Room 4.12\nDoor 4711'); assert.equal(tidy('  4711 \r\n'), '4711'); assert.equal(tidy('  a\n  b'), '  a\n  b');
  const from = Date.now(); for (const ch of ['\t', ' ', 'a', '1 ', '1.', ': ', '- ', 'a=', '\n1', '码1']) { const text = `x${ch.repeat(LONGEST)}y`.slice(0, LONGEST); assert.equal(wholeOf(cardOf(text)), tidy(text)); looksSecret(text); } assert.ok(Date.now() - from < 4000, 'no text takes long');
});

test('a table of three columns or more stays a text, each figure under its own heading; one that is too wide has its lines broken', () => {
  const { card, all } = screens('Region\tQ1\tQ2\nNorth\t112,4\t\nSouth\t8,1\t90,6'); assert.equal(card.kind, 'text');
  const at = (text) => { const s = all[0].shapes.find((x) => x.text === text); return [s.at[0], s.align ?? 'left']; };
  assert.deepEqual(at('112,4'), at('Q1')); assert.deepEqual(at('8,1'), at('Q1')); assert.deepEqual(at('90,6'), at('Q2')); assert.notDeepEqual(at('Q1'), at('Q2')); assert.equal(at('North')[0], L.left);
  const wide = Array(3).fill(Array(9).fill('1.234.567,00').join('\t')).join('\n'); assert.equal(cardOf(wide).pages[0].columns, undefined); assert.equal(bare(screens(wide).all.flatMap((s) => s.words.slice(1, -1)).join('')), bare(wide));
  assert.equal(kindOf('Day one\n① Gate\n② Lunch').parts.head, 'Day one');
});

test('no paste of 4,000 characters holds the page up, and a table whose last cell is empty keeps its columns', () => {
  for (const start of ['code', 'No.', 'Your code is', 'Password']) for (const fill of [' ', '\t', '1 ', '，', '- ', '码']) for (const end of ['x 12', '4711.', '']) {
    const text = `${start}${fill.repeat(3900 / fill.length)}${end}`, from = performance.now(); kindOf(text); looksSecret(text); assert.ok(performance.now() - from < 500, `${start} ${JSON.stringify(fill)} ${end}`);
  }
  assert.equal(cardOf('Name\tPhone\tNote\nAnna\t0301234\tcake\nBen\t0305678\t').pages[0].columns.length, 3);
});

test('passwords as phones suggest them, with a dash or a line between, ask first; a boarding pass does not', () => {
  for (const s of ['xubwoc-4Rakji-qywdyn', 'kfqaq5-zAfnav-9rapte', 'Kx7-mP2q_vN9', 'Sommer_2024', 'MyDog+Cat2024', 'Password\nHunter2!x', 'login: max\npass: Hunter2!']) assert.equal(looksSecret(s), true, s);
  for (const s of ['Boarding pass: A12', 'Password\nClick here to change it', 'report_2024.pdf', 'Monday-Friday', 'AB-1234-CD', '密码\n4711#']) assert.equal(looksSecret(s), false, s);
});

test('a long table keeps its columns on every page, under its heading; a wide one shows an empty cell', () => {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const text = ['Month\tRent\tPower', ...months.map((m, i) => `${m}\t${i === 1 ? '' : 900 + i}\t${70 + i}`)].join('\n'), { card, all } = screens(text);
  const at = (s, what) => { const one = s.shapes.find((x) => x.text === what); return one && [one.at[0], one.align]; };
  assert.equal(card.kind, 'text'); assert.ok(card.screens > 1); const power = at(all[0], 'Power'), rent = at(all[0], 'Rent'); assert.notDeepEqual(power, rent); assert.deepEqual(at(all[0], '71'), power, 'the power bill of February stands under Power');
  for (const s of all) { assert.deepEqual(at(s, 'Power'), power, 'the heading is on each page'); assert.deepEqual(at(s, 'Rent'), rent); }
  months.forEach((m, i) => { const s = all.filter((x) => at(x, m)); assert.equal(s.length, 1, m); assert.deepEqual(at(s[0], String(70 + i)), power); if (i !== 1) assert.deepEqual(at(s[0], String(900 + i)), rent); });
  assert.ok(all.flatMap((s) => s.words).includes('February   –   71'), 'glasses that take no picture get a sign for the empty cell'); assert.equal(wholeOf(kindOf(text)), text);
  // no heading of words: nothing is repeated
  const plain = Array.from({ length: 12 }, (_, i) => `${i}1\t${i}2\t${i}3`).join('\n'), rows = screens(plain).all; assert.ok(rows.length > 1); assert.equal(rows.filter((s) => at(s, '01')).length, 1);
  // a title above it, as a spreadsheet hands it over
  const titled = screens(`Costs of the whole house 2026\t\t\n${text}`).all; assert.deepEqual(at(titled[1], 'Power')?.length, 2); assert.equal(at(titled[1], 'Costs of the whole house 2026'), undefined); assert.ok(at(titled[0], 'Costs of the whole house 2026')); assert.deepEqual(at(titled[0], '71'), at(titled[0], 'Power'));
  const wide = ['Name\tFirst quarter\tSecond quarter\tThird quarter\tFourth quarter\tTogether', 'North\t1.234.567,00\t\t1.234.569,00\t1.234.570,00\t9'].join('\n'), got = screens(wide);
  assert.equal(got.card.pages[0].columns, undefined); assert.match(got.all.flatMap((s) => s.shapes).map((s) => s.text ?? '').join(' '), /567,00\s+–\s+1\.234\.569/);
});

test('a code whose letters look alike is painted letter by letter in a fixed-width font; words and figures are not', () => {
  const codes = (text, more) => screens(text, more).all.map((s) => s.shapes.filter((x) => x.code).map((x) => x.text).join(''));
  for (const [text, want] of [['Booking: QX7-1O0', 'QX7-1O0'], ['kL0Il9x-4x40', 'kL0Il9x-4x40'], ['Passwort: kL0Il9xQ', 'kL0Il9xQ'], ['WiFi password: kL0Il9xQ', 'kL0Il9xQ'], ['Wi-Fi 密码：kL0Il9xQ', 'kL0Il9xQ'], ['Booking: XKOIQL', 'XKOIQL']]) {
    assert.equal(codes(text)[0], want, text); assert.equal(wholeOf(kindOf(text)), text);
  }
  const wifi = 'Network: Guest\nPassword: kL0Il9xQ'; assert.deepEqual(codes(wifi), ['kL0Il9xQ', '', 'kL0Il9xQ']);
  for (const text of ['Door code 4711', '0151 23456789', 'Illinois', 'All in one line', '10:30 AM', '1.234,56 €', '100ml', 'Total: 1.100 kWh', 'https://example.org/l1I0', 'Tea\nOil\nMilk', 'Name: Olli\nRoom: 101', '密码：0101']) assert.deepEqual(codes(text).join(''), '', text);
  // a long one: every letter of it, on as many lines as it needs, inside the picture
  for (const n of [9, 10, 14, 15, 24, 25, 48, 63]) for (const text of ['kL0Il9xQ'.repeat(8).slice(0, n), `Password: ${'mW0@lI1W'.repeat(8).slice(0, n)}`]) for (const s of screens(text).all) {
    const lines = s.shapes.filter((x) => x.code); assert.equal(lines.map((x) => x.text).join(''), text.replace('Password: ', ''), `${n}: ${text}`);
    for (const one of lines) assert.ok(one.at[0] + codeWide(one.text, one.size) <= L.right + 1 && one.at[1] + one.size / 2 <= L.last + 2, `${n}: ${one.text}`);
  }
});

test('how a code is painted: each letter by itself in its own place, and a plain zero gets a dot', () => {
  const painted = (mark) => {
    const said = [], dots = [], c = { canvas: { width: 576 }, save() {}, restore() {}, setTransform() {}, fillRect() {}, beginPath() {}, arc: (...a) => dots.push(a), fill() {}, fillText(t, x) { said.push([t, x, this.font]); }, measureText: () => ({ width: 10, actualBoundingBoxAscent: 20, actualBoundingBoxDescent: 10 }) };
    paint(c, [{ text: '4x0', at: [100, 50], size: 60, code: true, light: 15 }, { text: '0l', at: [500, 50], size: 60, code: true, align: 'right' }], { plainZero: () => mark }); return { said, dots };
  };
  const { said, dots } = painted(true); assert.deepEqual(said.map(([t]) => t).join(''), '4x00l'); const step = codeWide('0', 60);
  assert.ok(Math.abs(said[1][1] - said[0][1] - step) < 0.01 && Math.abs(said[4][1] + step / 2 - 500) < 0.01); assert.ok(said.every(([, , font]) => /ui-monospace.*monospace$/.test(font))); assert.equal(dots.length, 2); assert.equal(dots[0][0], said[2][1]);
  assert.equal(painted(false).dots.length, 0, 'a zero that has a mark already keeps it');
});
