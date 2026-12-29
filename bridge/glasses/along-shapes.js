// The pictures of what was taken along: a card (along-kind.js) as shapes for paint.js, with the numbers of lens.js only.
// The glasses (along.js) and the computer's page (panel/along.js) paint the very same ones.
//
// A card has one screen or more: the pages of a long text, the lines of a list, and for names and values the whole table (0) and
// then each row large. Nothing is ever cut without a word: what does not fit is on the next screen, and a card whose parts do
// not fit in its picture is shown as text instead.
import { L, T, quiet, mark, lineOf } from './lens.js';
import { glued } from './text.js';
import { wideOf } from './pick.js';
import { codeWide } from './paint.js';
import { keys, withHold } from './menu.js';
import { kindOf, guessWide, wholeOf, isValue, looksAlike } from './along-kind.js';

const Z = L.size, TOP = 40, LOW = L.last - 6, HIGH = LOW - TOP;               // between the top line and the lowest thing that is painted
export const WORDS = {
  en: { here: 'With you', page: 'Page {n}', line: 'Line {n}', done: '{n} done' },
  zh: { here: '随身带着', page: '第 {n} 页', line: '第 {n} 行', done: '完成 {n} 行' },
  'zh-Hant': { here: '隨身帶著', page: '第 {n} 頁', line: '第 {n} 行', done: '完成 {n} 行' },
};
const wordsOf = (lang) => WORDS[lang] ?? WORDS.en;

/** How wide a text is: the careful guess, so that the computer and the glasses break a text at the same place, or what the painter measures when that is more. */
const wide = (text, size, weight = size >= Z.title ? 700 : 500) => { const guess = guessWide(text, size); return Math.max(guess, globalThis.document ? wideOf(text.replaceAll('\t', TAB), size, weight) : 0); };
const TAB = '   ';                                                             // a canvas shows a tab as one narrow space: two cells would run together
const PIECES = /[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]+|\s+|./gu;
const letters = (s) => (globalThis.Intl?.Segmenter ? [...new Intl.Segmenter().segment(s)].map((x) => x.segment) : [...s]);
/** A text on lines that fit into room, every letter of it on one of them. Only the spaces at which a line ends are not shown. */
export function linesFor(text, size, room = L.wide, code = false) {
  const out = [];
  for (const part of String(text).split('\n')) {
    let line = '';
    const fits = (s) => (code ? codeWide(s, size) : wide(s, size)) <= room;
    for (const piece of glued(part.match(PIECES) ?? [])) {
      if (fits(line + piece)) { line += piece; continue; }
      if (!piece.trim()) { if (line.trim()) { out.push(line); line = ''; } continue; }
      if (line.trim()) { out.push(line.trimEnd()); line = ''; }
      if (fits(line + piece)) { line += piece; continue; }
      for (const ch of letters(piece)) { if (line && !fits(line + ch)) { out.push(line); line = ''; } line += ch; }      // one word longer than a line
    }
    out.push(line.trimEnd());
  }
  return out;
}
const inOne = (text, size, room) => wide(text, size) <= room && !/\n/.test(text);
/** Does no word have to be broken at this size? */
const whole = (text, size, room, code) => (text.match(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]+/g) ?? []).every((w) => (code ? codeWide(w, size) : wide(w, size)) <= room);
/** The largest way to show all of a text: { size, lines }, or null. ways: [size, lines]. A code (looksAlike) is painted letter by letter. */
function largest(text, ways, room = L.wide, code = false) {
  for (const [size, most] of ways) { if (!whole(text, size, room, code) && size !== ways.at(-1)[0]) continue; const lines = linesFor(text, size, room, code); if (lines.length <= most) return { size, lines, high: lines.length * lineOf(size), code }; }
  return null;
}
/** Lines from a height on, y being the upper edge of the first one. */
const column = (make, { size, lines, code }, x, y, more = code ? { code } : {}) => lines.flatMap((line, i) => (line.trim() ? [make(line.replaceAll('\t', TAB), x - (size === Z.hero ? L.ink.hero : 0), Math.round(y + (i + 0.5) * lineOf(size)), size, more)] : []));

// ---- one large thing: a number, or one row of names and values ------------------------------------------------------------
function large({ pre = '', main, post = '' }) {
  const small = (s) => (s ? largest(s, [[Z.text, 2], [Z.small, 3]]) : null), before = small(pre.trim()), after = small(post.trim());
  if ((pre.trim() && !before) || (post.trim() && !after)) return null;
  const room = HIGH - (before ? before.high + 6 : 0) - (after ? after.high + 6 : 0);
  const now = largest(main, [[Z.hero, 1], [Z.number, 1], [Z.title, Math.floor(room / lineOf(Z.title))]], L.wide, looksAlike(main));
  if (!now) return null;
  // the large thing stands in the middle; the words keep close to it
  const y = Math.min(Math.max(L.middle + 6 - now.high / 2, TOP + (before ? before.high + 6 : 0)), LOW - now.high - (after ? after.high + 6 : 0));
  return [...(before ? column(quiet, before, L.left, y - before.high - 2) : []), ...column(T, now, L.left, y), ...(after ? column(quiet, after, L.left, y + now.high) : [])];
}

// ---- names and values: the table -----------------------------------------------------------------------------------------------
function table(rows, codes = true) {
  const n = rows.length, code = (r) => codes && looksAlike(r.value);
  for (const [name, value, step] of [[Z.text, Z.title, 62], [Z.text, Z.title, 50], [Z.text, Z.text, 40], [Z.text, Z.text, 34], [Z.small, Z.small, 34]]) {
    if (n * step > HIGH || !rows.every((r) => wide(r.name, name) + 24 + (code(r) ? codeWide(r.value, value) : wide(r.value, value)) <= L.wide)) continue;
    const from = TOP + (HIGH - n * step) / 2;
    return rows.flatMap((r, i) => { const y = Math.round(from + (i + 0.5) * step); return [quiet(r.name, L.left, y, name), T(r.value, L.right, y, value, { align: 'right', ...(code(r) ? { code: true } : {}) })]; });
  }
  return codes ? table(rows, false) : null;                                 // a long one: each line large, a tap away, has it letter by letter
}

// ---- a list: one line large, the next ones quiet under it -------------------------------------------------------------------------
const ITEM = L.right - L.mark;
const itemOf = (text) => largest(text, [[Z.title, 3], [Z.text, 6], [Z.small, 8]], ITEM);
function listAt({ head, items }, at, ticked) {
  const now = itemOf(items[at].text), tick = (i) => ticked.includes(i), over = head && now.high + 8 + lineOf(Z.small) <= HIGH - 8;
  let y = TOP + (over ? lineOf(Z.small) + 8 : 8);
  const shapes = [...(over ? [quiet(head, L.left, TOP + lineOf(Z.small) / 2, Z.small)] : []), mark(Math.round(y + lineOf(now.size) / 2), { done: tick(at), lit: true }), ...column(T, now, L.mark, y)];
  y += now.high + 12;
  // a next line that is too long for one is broken, and stands there only when all of it fits
  for (let i = at + 1; i < items.length; i++) {
    const next = largest(items[i].text, [[Z.text, 1], [Z.small, 2]], ITEM);
    if (!next || y + next.high > LOW) break;
    shapes.push(mark(Math.round(y + lineOf(next.size) / 2), { done: tick(i) }), ...column(quiet, next, L.mark, y));
    y += next.high + 5;
  }
  return shapes;
}

// ---- a text: large when it is short, else pages --------------------------------------------------------------------------------------
const PAGE = Math.floor(HIGH / lineOf(Z.text));
export function pagesOf(text) {
  const one = largest(text, [[Z.hero, 1], [Z.number, 2], [Z.title, Math.floor(HIGH / lineOf(Z.title))], [Z.text, PAGE]], L.wide, looksAlike(text));
  if (one) return [one];
  const pages = [], lines = linesFor(text, Z.text);
  for (let page = []; lines.length || page.length;) {
    while (!page.length && lines.length && !lines[0].trim()) lines.shift();     // no page begins with an empty line
    while (page.length < PAGE && lines.length) page.push(lines.shift());
    while (page.length && !page.at(-1).trim()) page.pop();
    if (page.length) pages.push({ size: Z.text, lines: page, high: page.length * lineOf(Z.text) });
    page = [];
  }
  return pages;
}

/** The lines of a list that are ticked in the text itself: [x]. */
export const doneIn = (text) => (kindOf(text).parts.items ?? []).flatMap((item, i) => (item.done ? [i] : []));
const EMPTY = '–';                                                             // stands for an empty cell where the columns do not show it
const YEAR = /^(?:19|20)\d\d$/, filled = (row) => row.filter((c) => c.trim()).length;
/** The rows of cells from a spreadsheet, three columns or more, each as long as the longest; null for another text. A line without a tab is a title or empty. */
function rowsOf(text) {
  const rows = text.split('\n').map((l) => l.split('\t')), n = Math.max(...rows.map((r) => r.length));
  if (n < 3 || rows.filter((r) => r.length > 1).length < Math.max(2, rows.length / 2)) return null;
  return rows.map((r) => [...r, ...Array(n - r.length).fill('')]);
}
const isTitle = (row) => filled(row) === 1 && Boolean(row[0].trim());
/** A row in words: an empty cell has a sign, so that no figure seems to belong to another column. */
const inWords = (row) => (filled(row) === 0 ? '' : isTitle(row) ? row[0] : row.map((c) => (c.trim() ? c : EMPTY)).join('\t'));
/** The pages of such a table, with every column at the same place on each of them, or null when they do not fit side by side.
 *  A heading in words over columns of figures stands on every page. */
function gridOf(rows) {
  const n = rows[0].length, from = rows.findIndex((r) => filled(r) > 1), head = rows[from], under = rows.slice(from + 1).filter((r) => !isTitle(r));
  if (!head) return null;
  // figures stand under each other at their right end, words at their left
  const right = head.map((_, c) => c > 0 && under.some((r) => r[c].trim()) && under.every((r) => !r[c].trim() || isValue(r[c].trim()))), over = head.filter((c, i) => right[i] && c.trim());
  const heads = over.length > 0 && (over.some((c) => /^\p{L}/u.test(c.trim())) || over.every((c) => YEAR.test(c.trim()))) && !(from + 1 >= rows.length);
  const ways = [Z.text, Z.small].flatMap((size) => {
    if (rows.some((r) => isTitle(r) && wide(r[0], size) > L.wide)) return [];
    const room = head.map((_, c) => Math.max(...rows.filter((r) => !isTitle(r) || c).map((r) => wide(r[c].trim(), size)))), gap = Math.min(40, (L.wide - room.reduce((a, b) => a + b, 0)) / (n - 1));
    if (gap < 14) return [];
    return [{ size, most: Math.floor(HIGH / lineOf(size)), columns: room.map((w, c) => { const x = Math.round(L.left + room.slice(0, c).reduce((a, b) => a + b + gap, 0)); return { x: right[c] ? Math.round(x + w) : x, right: right[c] }; }) }];
  });
  const way = ways.find((w) => rows.length <= w.most) ?? ways[0];
  if (!way) return null;
  const { size, most, columns } = way, page = (cells) => ({ size, columns, cells, lines: cells.map(inWords), high: cells.length * lineOf(size) });
  const pages = [page(rows.slice(0, most))], again = heads && from < most ? [head] : [];
  for (let at = most; at < rows.length; at += most - again.length) pages.push(page([...again, ...rows.slice(at, at + most - again.length)]));
  return pages;
}
const grid = ({ size, cells, columns }, y) => cells.flatMap((row, i) => row.flatMap((cell, c) => { const right = columns[c].right && !isTitle(row); return cell.trim() ? [T(cell.trim(), right || !isTitle(row) ? columns[c].x : L.left, Math.round(y + (i + 0.5) * lineOf(size)), size, right ? { align: 'right' } : {})] : []; }));

// ---- a card -----------------------------------------------------------------------------------------------------------------------------
/** A card as it can be shown: { kind, parts, title, screens }. Parts that do not fit in their picture: the text instead. */
export function cardOf(text, asText = false) {
  const got = kindOf(text, { asText }), { kind, parts } = got;
  const fits = kind === 'number' ? large({ ...parts, main: parts.number }) : kind === 'pairs' ? table(parts.rows) && parts.rows.every((r) => large({ pre: r.name, main: r.value })) : kind === 'list' ? parts.items.every((i) => itemOf(i.text)) && (!parts.head || (inOne(parts.head, Z.small, L.wide) && itemOf(parts.items[0].text).high <= 150)) : true;
  const card = fits ? got : { ...got, kind: 'text', parts: { text: wholeOf(got) } };
  if (card.kind === 'text') { const rows = rowsOf(card.parts.text); card.pages = (rows && gridOf(rows)) ?? pagesOf(rows ? rows.map(inWords).join('\n') : card.parts.text); }
  card.screens = card.kind === 'pairs' ? 1 + parts.rows.length : card.kind === 'list' ? parts.items.length : card.pages?.length ?? 1;
  return card;
}

/** One screen of a card: { shapes, bottom, words }. screen: which of its screens; at and of: which card of how many; ticked: the lines of a
 *  list that are done; still: how many cards and screens a swipe can reach. */
export function shapesOf(card, { lang = 'en', screen = 0, at = 0, of = 1, ticked = [] } = {}) {
  const w = wordsOf(lang), { kind, parts } = card, n = Math.max(0, Math.min(card.screens - 1, screen)), move = (of > 1 || (kind !== 'pairs' && card.screens > 1)) && 'move';
  // which line it is, and how many are ticked: one that was left out further up is not in sight at the end
  const right = kind === 'pairs' || card.screens < 2 ? '' : [(kind === 'list' ? w.line : w.page).replace('{n}', `${n + 1}/${card.screens}`), ...(kind === 'list' && ticked.length ? [w.done.replace('{n}', ticked.length)] : [])].join('   ');
  const left = of > 1 ? `${w.here}   ${at + 1}/${of}` : w.here, row = kind === 'pairs' && n ? parts.rows[n - 1] : null;
  const body = kind === 'number' ? large({ ...parts, main: parts.number }) : row ? large({ pre: row.name, main: row.value }) : kind === 'pairs' ? table(parts.rows)
    : kind === 'list' ? listAt(parts, n, ticked) : card.pages[n].columns ? grid(card.pages[n], card.screens > 1 ? TOP : TOP + Math.max(0, (HIGH - card.pages[n].high) / 2 - 8)) : column(T, card.pages[n], L.left, card.screens > 1 ? TOP : TOP + Math.max(0, (HIGH - card.pages[n].high) / 2 - 8));
  const touch = kind === 'list' ? (ticked.includes(n) ? 'untick' : 'tick') : kind === 'pairs' ? 'show' : '';
  // where a tap has a use of its own, the page puts "Hold: talk" into the words itself, and the picture has it from here
  const low = touch ? keys(lang, touch, move, 'back') : keys(lang, 'hold', move, 'back'), bottom = withHold(low);
  const done = (i) => (ticked.includes(i) ? '√' : '○');
  // the same in words, for a screen reader and for glasses that take no picture
  const said = kind === 'number' ? ['', parts.pre.trim(), parts.number, parts.post.trim()] : row ? ['', row.name, row.value] : kind === 'pairs' ? parts.rows.map((r) => `${r.name}   ${r.value}`)
    : kind === 'list' ? [...(parts.head ? [parts.head] : []), ...parts.items.slice(n, n + 6).map((i, k) => `${k ? '  ' : '>'} ${done(n + k)} ${i.text}`)] : card.pages[n].lines;
  return {
    shapes: [quiet(left, L.left, L.top, Z.small), ...(right ? [quiet(right, L.right, L.top, Z.small, { align: 'right' })] : []), ...body],
    bottom, words: [[left, right].filter(Boolean).join('   '), ...said.map((l) => l.replaceAll('\t', TAB)), low],
  };
}
