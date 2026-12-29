// The drawn screens of the tools, all with the numbers of lens.js. A scene answers a drawn screen (draw.js):
// the top line and the line with the touches are ordinary text, there at once; between them stands one picture in
// four pieces, of which only those that changed are sent. The words of the picture lie under it as ordinary
// text, so that a new page says something before its pictures are there. Where nothing can be painted
// (canPaint in pick.js) a tool shows its words instead.
import { L, T, quiet, ring, sign, bar, mark as spot, lineOf, MARK, SIGN, RING } from './lens.js';
import { cutDots, wrapDots, pixelsOf } from './text.js';
import { LINE } from './draw.js';
import { picture, region, linesOfBold, wideOf, clockShapes } from './pick.js';

const Z = L.size, WIDE = L.right - L.left + 8, BODY = 38;                      // BODY: where the picture begins, under the top line
const text = (x, y, w, lines, more = {}) => ({ x, y, w, h: lines.length * LINE + 2, text: lines.join('\n'), dim: true, ...more });
/** One word can be wider than the room: it would be squeezed. */
const longest = (words, size) => Math.max(0, ...(String(words).match(/[^\s\u2e80-\u9fff\uff00-\uffef]+/g) ?? []).map((w) => wideOf(w, size)));
/** The largest of the sizes [size, lines] in which all the words fit into so many lines; the last one when none does. rows: the lines they take. */
export function fitted(words, room, sizes) {
  const found = sizes.find(([size, lines]) => linesOfBold(words, size, room) <= lines && longest(words, size) <= room), [size, lines] = found ?? sizes.at(-1);
  return { size, lines, fits: Boolean(found), rows: Math.min(linesOfBold(words, size, room), lines) };
}
/** Words that were fitted, from a first line on: y is the middle of that line. */
const from = (make, words, x, y, f, room, more = {}) => make(words, x, y + ((f.rows - 1) * lineOf(f.size)) / 2, f.size, { room, lines: f.lines, ...more });

const CLOCK = 84;
/** Where one is, and on a screen that stays open the time of day, which ends at the right edge. */
export function topLine(title, clock = '') {
  if (!clock) return [text(L.left, 4, WIDE, [cutDots(title)])];
  const wide = clock.includes('午') ? Math.max(CLOCK, pixelsOf(clock) + 14) : CLOCK, free = wide - 8 - pixelsOf(clock);   // 下午12:30 is wider
  return [text(L.left, 4, WIDE - wide - 8, [cutDots(title, WIDE - wide - 16)]), text(L.right - wide + 8, 4, wide, [`${' '.repeat(Math.max(0, Math.round(free / 5)))}${clock}`])];
}
/** "Shopping list   1/5": the count is never cut. */
const counted = (title, count, room) => (count ? `${cutDots(title, room - pixelsOf(`   ${count}`))}   ${count}` : title);
const titleRoom = (clock) => (clock ? WIDE - CLOCK - 16 : WIDE - 12);
/** Is all of this title on the top line, beside the count? Where it is a refusal and is not, the words are shown. */
export const titleFits = (title, count, clock = '') => cutDots(title, titleRoom(clock) - (count ? pixelsOf(`   ${count}`) : 0)) === title;
/** foot: one line or more, the last one with the touches. under: [x, y, lines], the words of the picture. ask: ordinary text above
 *  the picture, which then begins further down (from). */
function scene({ title = '', count = '', clock = '', shapes, from: top = BODY, under = null, ask = null, foot, words, page, pictures }) {
  const y = L.foot - (foot.length - 1) * LINE, high = Math.min(L.last, y - 2) - top;
  return {
    words, ...(page === undefined ? {} : { page }),
    texts: [...topLine(counted(title, count, titleRoom(clock)), clock), ...(ask ? [ask] : []), ...(under ? [text(under[0], under[1], L.right - under[0] + 8, under[2], { dim: false, under: true })] : []), text(L.left, y, WIDE, foot)],
    pictures: pictures ?? [region(0, top, 576, high - (high % 2), shapes)],
  };
}

/** A title and up to a few quieter lines beside the large ring, in the middle of it. lines: words, or { text, lit }. room: down to where. */
function beside(title, lines) {
  const room = L.right - L.ring, { size, rows, lines: most } = fitted(title, room, lines.length > 2 ? [[Z.title, 1], [Z.text, 2], [Z.small, 3]] : [[Z.title, 2], [Z.text, 3], [Z.small, 4]]), high = size === Z.title ? rows * 44 : rows * lineOf(size) + 8;
  const all = lines.filter(Boolean).map((l) => (typeof l === 'string' ? { text: l } : l)).map((l) => { const f = fitted(l.text, room, l.most ? [[Z.text, l.most], [Z.small, l.most + 1]] : [[Z.text, 1], [Z.small, 1]]); return { ...l, ...f, high: 32 + (f.rows - 1) * lineOf(f.size) }; });
  let y = L.middle - (high + all.reduce((n, l) => n + l.high, 0)) / 2;
  const out = [T(title, L.ring, y + high / 2, size, { bold: true, room, lines: most })];
  y += high + 18;
  for (const l of all) { out.push(from(l.lit ? T : quiet, l.text, L.ring, y, l, room)); y += l.high; }
  return out;
}
const inRing = (number, unit, make = T) => [make(number, RING.x, unit ? 128 : 140, [...number].length > 5 ? Z.title : Z.number, { bold: true, align: 'center', room: 150 }), ...(unit ? [quiet(unit, RING.x, 172, Z.small, { align: 'center', room: 130 })] : [])];

/** The large ring as two pieces: a change of the number, or of most of the ring, is one of them. */
const ringed = (shapes) => [region(14, 46, 188, 144, shapes), region(14, 190, 188, 42, shapes)];
/** Time, or a part of it, in the large ring: number and unit inside, or an icon. blank: the dark half of a blink. dim: it stands still. */
export function ringScene({ title, clock, share, number = '', unit = '', icon = '', name, lines = [], blank = false, dim = false, keys, words, page = 'ring' }) {
  const within = blank ? [] : [...ring(share, RING, !dim), ...(icon ? [{ icon, at: [RING.x, RING.y], size: L.icon.ring, width: L.bell, light: L.on }] : inRing(number, unit, dim ? quiet : T))];
  const said = beside(name, lines), top = Math.min(...said.map((s) => s.at[1] - ((s.lines ?? 1) * lineOf(s.size)) / 2)), few = top >= 68;      // little enough for one row of pieces
  return scene({ title, clock, words, page, foot: [keys], under: [L.ring, 110, [cutDots(name, 318), ...lines.slice(0, 2).map((l) => cutDots(l.text ?? l, 318))]],
    ...(few ? { pictures: [...ringed(within), region(224, 66, 352, 144, said)] } : { shapes: [...within, ...said] }) });
}

/** A timer that runs: digits as large as they can be, a bar for what is left, its name and when it is up. The digits are
 *  one picture, the bar with its two words another: only pieces that changed are sent. */
export function timerScene({ title, clock, time, share, name, up, dim = false, foot, words }) {
  const make = dim ? quiet : T;
  return scene({ title, clock, words, foot, page: 'timer', under: null, pictures: [
    region(0, 50, 576, 112, [make(time, L.left - L.ink.timer, 108, Z.timer, { room: 556 })]),
    region(0, 176, 576, 64, [...bar(share, 184, { lit: !dim }), T(name, L.left, 222, Z.text, { room: L.wide - 24 - wideOf(up, Z.text) }), quiet(up, L.right, 222, Z.text, { align: 'right' })]),
  ] });
}
/** A time of day, like the one on the first screen, with what it is under it. */
export function clockScene({ title, clock = '', time, lines = [], foot, words }) {
  const step = lines.length > 2 ? 28 : 32, y = lines.length > 2 ? 178 : 184;
  return scene({ title, clock, words, foot, page: 'clock', under: [L.left, 168, lines.map((l) => cutDots(l.text ?? l))], shapes: [...clockShapes(time), ...lines.map((l, i) => (l.lit ? T : quiet)(l.text ?? l, L.left, y + i * step, Z.text, { room: L.wide }))] });
}

/** The list: the chosen line large between the one before it and those after it; where fewer than three follow, more of those
 *  before it, so that nothing of a short one is out of sight. before: all that stand above, the nearest last. A line has a ring to tick (done), or a lead before
 *  it: what a timer still has. more(n): "and 2 more". note: words that have to be there. */
export function listScene({ title, count, clock, before, chosen, after, more, note, keys, words }) {
  const x = chosen.lead ? L.sign : L.mark, room = L.right - x, lead = (i, y, more) => (i.lead ? (more.lit ? T : quiet)(i.lead, L.left, y, Z.text, { bold: Boolean(more.lit), room: 104 }) : spot(y, { done: i.done, ...more }));
  const now = fitted(chosen.text, room, [[Z.title, 1], [Z.text, 2], [Z.small, 2], [Z.small, 6]]);
  // a long line has the rows it needs: fewer of the next ones then stand under it
  const extra = Math.max(0, now.rows - 2) * lineOf(now.size), places = Math.max(0, 3 - Math.ceil(extra / 36));
  const rest = after.length <= places ? after : places ? [...after.slice(0, places - 1), { more: more(after.length - places + 1) }] : [];
  const up = extra ? 1 : 1 + places - rest.length, above = before.length <= up ? before : up > 1 ? [{ more: more(before.length - up + 1) }, ...before.slice(1 - up)] : before.slice(-1);
  const y = 106 + Math.max(0, above.length - 1) * 36, cut = (i) => cutDots(i.text ?? i.more, room - 16), row = (i, y) => [...(i.more ? [] : [lead(i, y, {})]), quiet(i.text ?? i.more, x, y, Z.text, { room })];
  return scene({
    title, count: [count, note].filter(Boolean).join('   '), clock, words, foot: [keys], under: [x, 44, [...(above.length ? above.map(cut) : [' ']), ...wrapDots(chosen.text, room - 16, 6), ...rest.map(cut)]],
    shapes: [...above.flatMap((i, n) => row(i, 58 + n * 36)), lead(chosen, y, { lit: true }), T(chosen.text, x, y, now.size, { bold: true, room, lines: now.lines }), ...rest.flatMap((i, n) => row(i, y + 48 + extra + n * 36))],
  });
}

/** One step: how far it is in the small ring, its words large where they fit. of: 0 while nobody knows how many there will be. null: too long for this, show the words. */
export function stepScene({ at, of, title, clock, step = '', page = at, foot, words }) {
  if (step.includes('\n')) return null;                 // lines of their own (a step out of a paper): the words show them
  const room = L.right - L.sign, end = L.foot - (foot.length - 1) * LINE - 6;
  const sizes = [Z.title, Z.text, Z.small].map((size) => [size, Math.min(size === Z.title ? 3 : 12, Math.floor((end - 70 + lineOf(size) / 2 - size / 2) / lineOf(size)))]).filter(([, n]) => n > 0), now = sizes.length ? fitted(step, room, sizes) : { fits: false };
  if (!now.fits) return null;
  const y = Math.max(BODY + 4 + now.size / 2, now.rows > 5 ? 0 : L.row - (now.size === Z.title ? 0 : 12));
  if (y + (now.rows - 1) * lineOf(now.size) + now.size / 2 > end) return null;
  return scene({
    title, clock, words, foot, page, under: [L.sign, 70, wrapDots(step, room - 10, Math.floor((end - 72) / LINE))],      // a page of its own for each step: its text is there before the picture
    shapes: [...ring(of ? at / of : 0, SIGN), T(of ? `${at}/${of}` : at, SIGN.x, SIGN.y + 1, [...`${at}${of}`].length > 3 ? Z.small : Z.text, { bold: true, align: 'center' }), from(T, step, L.sign, y, now, room)],
  });
}

/** A question: each answer a line with a ring before it; the chosen one is full and bright. */
export function questionScene({ title, count, ask, choices, at, keys, page, words }) {
  const lines = wrapDots(ask, 540, 3), top = BODY + lines.length * LINE + 6, room = 496, free = L.last - top, [size, most] = [[Z.text, 1], [Z.small, 1], [Z.small, 2]].find(([z, n]) => choices.every((c) => linesOfBold(c, z, room) <= n) && choices.length * lineOf(z) * n <= free) ?? [Z.small, 1];
  const step = Math.min(most > 1 ? 54 : 40, free / choices.length);
  return scene({ title, count, words, page, from: top, foot: [keys], ask: text(L.left, BODY - 2, WIDE, lines, { dim: false }), shapes: choices.flatMap((c, i) => { const y = Math.round(top + step * (i + 0.5)); return [spot(y, { full: i === at, lit: i === at }), (i === at ? T : quiet)(c, L.mark, y, size, { bold: i === at, room, lines: most })]; }),
    under: [L.mark, top, choices.map((c) => cutDots(c, 480))] });
}
/** Right or wrong: the question stays, quiet; the right answer is the largest thing, beside a tick or a cross. yours: "You said: Saturn", or ''. */
export function answerScene({ title, count, ask, right, said, answer, yours, keys, page, words }) {
  const room = L.right - L.sign, asked = wrapDots(ask, 540, 2), now = fitted(answer, room, [[Z.title, 2], [Z.text, 3], [Z.small, 3]]), y = now.rows > 2 ? 142 : 148, top = 96;
  return scene({ title, count, words, page, from: top, foot: [keys], ask: text(L.left, BODY - 2, WIDE, asked), under: [L.sign, 100, [said, cutDots(answer, 420), ...(yours ? [cutDots(yours, 420)] : [])]], shapes: [
    ...sign(right ? 'check' : 'cross', right, L.on, { ...SIGN, y }), quiet(said, L.sign, 112, Z.text, { room }), from(T, answer, L.sign, y, now, room),
    ...(yours ? [from(quiet, yours, L.sign, y + (now.rows - 1) * lineOf(now.size) + 38, fitted(yours, room, [[Z.text, 1], [Z.small, 2]]), room)] : [])] });
}
/** The end of a quiz or a round of cards: the score in a ring that is as full as the score, beside what can be done next. */
export function scoreScene({ title, score, of, lines, keys, words }) {
  return scene({ title, words, page: 'end', foot: [keys], ask: text(L.ring, 46, L.right - L.ring + 8, lines.slice(0, 7), { dim: false }), pictures: ringed([...ring(score / of), ...inRing(`${score}/${of}`, '')]) });
}

/** A talk under way: the time that is left, the next point large, those after it quiet. mic: whether the microphone is on, always there. */
export function talkScene({ time, late, count, now, done, next, mic, keys, words }) {
  const { size, lines, rows } = fitted(now, L.wide, [[Z.title, 2], [Z.text, 3]]);
  return scene({ title: `${count}   ${mic}`, words, foot: [keys], under: [L.left, 96, wrapDots(now, 540, 2)], ask: text(L.left, 188, WIDE, [0, 1].map((n) => (next[n] ? cutDots(next[n]) : ' '))), pictures: [region(16, 40, 288, 40, [(late ? T : quiet)(time, L.left, 60, fitted(time, 270, [[Z.title, 1], [Z.text, 1]]).size, { bold: true, room: 280 })]),
    region(0, 88, 576, 96, [(done ? quiet : T)(now, L.left, 88 + 8 + (rows * lineOf(size)) / 2, size, { bold: true, room: L.wide, lines })])] });
}

/** Something the wearer said, was told or is asked, large, beside a sign. top: a quiet line over it, note: one under it. null: too long for this, show the words. */
export function saidScene({ icon, lit = true, top, said, note = '', keys, page, words }) {
  if (/\n/.test(said)) return null;
  const room = L.right - L.sign, now = fitted(said, room, [[Z.title, 2], [Z.text, note ? 4 : 5], [Z.small, note ? 5 : 7]]), under = note ? fitted(note, room, [[Z.text, 1], [Z.small, 2]]) : null;
  if (!now.fits || (under && !under.fits)) return null;
  const y = now.rows > 3 ? 64 : L.row, end = y + (now.rows - 1) * lineOf(now.size);
  return scene({
    title: top, words, page, foot: [keys], under: [L.sign, 74, wrapDots(said, room - 10, 5)],
    shapes: [...sign(icon, lit, L.on), from(T, said, L.sign, y, now, room), ...(note ? [from(quiet, note, L.sign, end + now.size / 2 + 28, under, room)] : [])],
  });
}

/** A flash card. asked: its front, alone and as large as it goes, or small and quiet over its answer. note: a quiet line at the bottom. null: too long for this, show the words. */
export function cardScene({ title, count, asked, answer = '', note = '', keys, page, words }) {
  if (/\n/.test(asked + answer) || Math.max(asked.length, answer.length) > 380) return null;
  const Q = fitted(asked, L.wide, answer ? [[Z.text, 2], [Z.small, 3]] : [[Z.number, 2], [Z.title, 4], [Z.text, 6], [Z.small, 7]]), under = note ? fitted(note, L.wide, [[Z.small, 1]]) : null;
  const top = answer ? 60 : 72, y = top + (Q.size - Z.small) / 2, end = y + (Q.rows - 1) * lineOf(Q.size), bottom = note ? 220 : L.last;
  if (!Q.fits || (under && !under.fits)) return null;
  const shapes = [from(answer ? quiet : T, asked, L.left, y, Q, L.wide)];
  let low = end + Q.size * 0.65;
  if (answer) {
    const begin = low + 14, A = fitted(answer, L.wide, [Z.number, Z.title, Z.text, Z.small].map((size) => [size, Math.floor((bottom - begin) / lineOf(size))]).filter(([, n]) => n > 0));
    if (!A.fits) return null;
    const first = Math.max(begin + A.size * 0.6, A.rows === 1 ? 140 : 0); low = first + (A.rows - 1) * lineOf(A.size) + A.size * 0.65;
    shapes.push(from(T, answer, L.left, first, A, L.wide));
  }
  if (low > bottom) return null;
  return scene({ title, count, words, page, foot: [keys], under: [L.left, 44, [...wrapDots(asked, 540, answer ? 3 : 7), ...(answer ? wrapDots(answer, 540, 4) : [])]], shapes: [...shapes, ...(note ? [quiet(note, L.left, 236, Z.small, { room: L.wide })] : [])] });
}

/** "Do this?": what a service is asked to change. Every word that will be sent is in it, and in the text under it, which is
 *  there before the picture: all = the same as lines of text. head: what is done, or the thing itself; fields: [name, value].
 *  null: not all of it fits, show the pages of words. */
export function yesScene({ icon, title, head, note = '', fields = [], all, foot, page, words }) {
  const room = L.right - L.sign, values = [head, note, ...fields.flat()];
  if (values.some((v) => /[\n\r]/.test(v) || v.length > 380) || pixelsOf(title) > WIDE - 12) return null;
  const now = fitted(head, room, [[Z.title, 2], [Z.text, 3], [Z.small, 4]]), said = note ? fitted(note, room, [[Z.text, 1], [Z.small, 1]]) : null;
  if (!now.fits || (said && !said.fits)) return null;
  const first = now.rows > 1 ? 72 : L.row, end = first + (now.rows - 1) * lineOf(now.size) + now.size / 2;
  const shapes = [...sign(icon, false, L.on), from(T, head, L.sign, first, now, room, { bold: true }), ...(note ? [quiet(note, L.sign, end + 22, said.size, { room })] : [])];
  const bottom = Math.min(L.last, L.foot - (foot.length - 1) * LINE - 4);
  const sized = fields.map(([name, value]) => [name, value, fitted(name, L.sign - L.left - 10, [[Z.small, 1]]), fitted(value, room, [[Z.small, 9]])]);
  if (sized.some(([, , n, v]) => !n.fits || !v.fits)) return null;
  // the first field's name stays clear of the sign, as far as there is room under the fields for that
  const high = sized.reduce((sum, [, , , v]) => sum + v.rows * lineOf(Z.small), 0), least = Math.max(L.row + SIGN.r + 14, end + (note ? 50 : 16));
  const spare = bottom - (least + high - lineOf(Z.small) / 2 - 2);
  let y = least + Math.max(0, Math.min(L.row + SIGN.r + 24 - least, spare));
  for (const [name, value, , v] of sized) {
    shapes.push(quiet(name, L.left, y, Z.small, { room: L.sign - L.left - 10 }), from(T, value, L.sign, y, v, room));
    y += v.rows * lineOf(Z.small);
  }
  return y - lineOf(Z.small) / 2 - 2 > bottom ? null : scene({ title, words, page, foot, under: [L.left, 36, all], shapes });
}

const ROW = 48;                       // four rows fit under the top of the display and end above the lowest thing that is painted
/** The picture of what became of several orders (the `did` card of the assistant): a row for each, at most four,
 *  { icon, words, state: 'done' | 'back' | 'not' | 'asks' | 'asking' | 'opens' }. at: the row that is chosen, -1 for none.
 *  Before a row a tick (done), a cross (not done) or a ring (the rest), then its sign; the words beside them are text. */
export function severalScene({ rows, at = -1, keys, words }) {
  const mid = (i) => i * ROW + ROW / 2;
  return {
    words,
    texts: [...rows.map((r, i) => text(L.sign, BODY + mid(i) - 14, 440, [cutDots(r.words, 432)], { dim: at >= 0 && i !== at })), text(L.left, L.foot, WIDE, [keys])],
    pictures: [region(0, BODY, 96, rows.length * ROW, rows.flatMap((r, i) => {
      const y = BODY + mid(i), lit = at < 0 || i === at, light = lit && r.state !== 'back' && r.state !== 'not' ? L.on : L.quiet;
      return [r.state === 'not' ? { icon: 'cross', at: [MARK, y], size: L.icon.mark, width: L.line, light } : spot(y, { done: r.state === 'done', full: i === at, lit }),
        ...(r.icon ? [{ icon: r.icon, at: [SIGN.x, y], size: L.icon.mark, width: L.line, light }] : [])];
    }))],
  };
}

// ---- askedScene and what only it uses, from here to the end of the file ----------------------
import { linesThatFit } from './paint.js';
/** What somebody asked the wearer, in the words that were heard, large, and under it what followed it (captions.js). A
 *  question that is too long shows its last lines: "..." says so. Every line is broken here, once, for the text and for the
 *  picture that lies over it. */
const SUPPORT = L.quiet;                         // the light of supporting words; 5 if that is too dark on real glasses
const ASKED_WIDE = 544, DOTS = 28, high = (size) => size * 1.22;   // from edge to edge; the room of "..."; from one line to the next
const linesAt = (words, size, room = ASKED_WIDE) => linesThatFit(words, (t) => linesOfBold(t, size, room) === 1).flatMap((line) => {
  const out = [''];                        // one word wider than the display (an address on the web) is broken where the line ends
  if (/[\s\u2e80-\uffef]/.test(line) || (pixelsOf(line) * size) / 17 <= room) return [line];
  for (const ch of line) { if ((pixelsOf(out.at(-1) + ch) * size) / 17 > room) out.push(''); out[out.length - 1] += ch; }
  return out;
});
const lastOf = (words, size, most) => { const all = linesAt(words, size); if (all.length <= most) return all; const some = linesAt(words, size, ASKED_WIDE - DOTS).slice(-most); return [`...${some[0]}`, ...some.slice(1)]; };
const firstOf = (words, size, most) => { const all = linesAt(words, size); if (all.length <= most) return all; const some = linesAt(words, size, ASKED_WIDE - DOTS).slice(0, most); return [...some.slice(0, -1), `${some.at(-1)}...`]; };
export function askedScene({ top, asked, after = '', keys, words }) {
  const block = (lines, size, y, light, bold) => lines.map((l, i) => ({ text: l, at: [0, y + high(size) * (i + 0.5)], size, light, ...(bold ? { bold } : {}) }));
  const box = (y, lines, most, dim = false) => text(16, y, 552, [...lines, ...Array(most - lines.length).fill(' ')], { dim }), head = text(16, 4, 552, [cutDots(top)], { dim: false }), foot = text(16, L.foot, 552, [keys]);
  const large = linesAt(asked, 36), size = large.length <= 3 ? 36 : 24, lines = size === 36 ? large : lastOf(asked, 24, 5), more = after ? firstOf(after, 24, 2) : [];
  return { words, page: 'asked', texts: [head, box(36, lines, 5), box(180, more, 2, true), foot],
    pictures: [picture(16, 36, ASKED_WIDE, 214, [...block(lines, size, 0, 15, true), ...block(more, 24, high(size) * lines.length + 8, SUPPORT)])] };
}
