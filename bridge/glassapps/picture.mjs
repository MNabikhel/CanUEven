// What an app hands to g.draw, made safe before it leaves this computer: a list of plain shapes with
// numbers and words, never more than the display can do. glasses/paint.js paints them.
import { ICON_NAMES, MOST_SHAPES, MOST_POINTS, MOST_DEEP } from '../glasses/paint.js';
import { seen } from './screen.mjs';
import { widthOf } from '../glasses/text.js';

export const MOST_BYTES = 60 * 1024;
const LISTS = ['box', 'circle', 'arc', 'path', 'area', 'at', 'dash'], NEEDS = { box: 4, circle: 3, arc: 5, path: 4, area: 6 };
const NUMBERS = ['fill', 'line', 'width', 'round', 'size', 'light', 'room', 'lines', 'turn', 'scale'], YES = ['smooth', 'bold', 'thin', 'blunt'];
const KINDS = ['group', 'path', 'box', 'circle', 'arc', 'area', 'text', 'icon'];      // the order paint.js looks for them
const tooMuch = (message) => Object.assign(new Error(message), { code: 'limit' });
const near = (n) => Math.round(Math.min(5000, Math.max(-5000, n)) * 100) / 100;

/** { shapes, odd }: the shapes that can be painted, and what could not be used, in words for whoever repairs the app. */
export function checkShapes(raw) {
  const odd = new Set();
  let shapes = 0, points = 0;
  if (!Array.isArray(raw)) return { shapes: [], odd: ['shapes is not a list. Write g.draw({ shapes: [ ... ], bottom, words }).'] };
  const walk = (list, deep) => {
    if (deep > MOST_DEEP) throw tooMuch(`Groups can be ${MOST_DEEP} deep at most.`);
    const out = [];
    for (const s of list) {
      if (s === null || s === false || s === undefined || s === '' || s === 0) continue;             // cond && { ... } leaves these
      if (Array.isArray(s)) { out.push(...walk(s, deep + 1)); continue; }     // a list made by map() and not spread
      const kind = typeof s === 'object' ? KINDS.find((k) => s[k] !== undefined && s[k] !== null) : null;
      if (!kind) { odd.add(`A shape is not known: ${JSON.stringify(s).slice(0, 80)}. There are: ${KINDS.join(', ')}.`); continue; }
      if (++shapes > MOST_SHAPES) throw tooMuch(`A picture can have ${MOST_SHAPES} shapes at most.`);
      const it = {};
      for (const k of LISTS) if (Array.isArray(s[k])) {
        if (s[k].some((v) => typeof v !== 'number' || !Number.isFinite(v))) odd.add(`"${k}" has something in it that is not a number. Is a value missing?`);
        it[k] = s[k].slice(0, MOST_POINTS * 2 + 2).map((v) => (typeof v === 'number' && Number.isFinite(v) ? near(v) : 0));
      }
      for (const k of NUMBERS) if (s[k] !== undefined && s[k] !== null) { if (typeof s[k] === 'number' && Number.isFinite(s[k])) it[k] = near(s[k]); else odd.add(`"${k}" is not a number.`); }
      for (const k of YES) if (s[k]) it[k] = true;
      if (typeof s.align === 'string') it.align = s.align.slice(0, 10);
      if (NEEDS[kind]) {
        if (!it[kind] || it[kind].length < NEEDS[kind]) { odd.add(`"${kind}" needs a list of at least ${NEEDS[kind]} numbers.`); continue; }
        if ((kind === 'path' || kind === 'area') && (points += it[kind].length / 2) > MOST_POINTS) throw tooMuch(`A picture can have ${MOST_POINTS} points at most.`);
      } else if (kind === 'group') {
        if (!Array.isArray(s.group)) { odd.add('"group" needs a list of shapes.'); continue; }
        it.group = walk(s.group, deep + 1);
      } else {
        if (!it.at || it.at.length < 2) odd.add(`"${kind}" needs a place: at: [x, y].`);
        if (kind === 'text') { it.text = seen(s.text).replace(/\s+/g, (gap) => (gap === '   ' ? gap : ' ')).slice(0, 400); if (typeof s.text === 'object') odd.add('"text" is not a text.'); else if (!it.text.trim() && String(s.text ?? '').trim()) odd.add('A text has only signs in it that the glasses cannot draw, such as emoji, and stays empty. Use an icon or draw the figure.'); }
        else if (ICON_NAMES.includes(s.icon)) it.icon = s.icon;
        else { odd.add(`There is no icon ${JSON.stringify(String(s.icon).slice(0, 30))}. There are: ${ICON_NAMES.join(', ')}.`); continue; }
      }
      out.push(it);
    }
    return out;
  };
  const tidy = walk(raw, 0);
  if (Buffer.byteLength(JSON.stringify(tidy)) > MOST_BYTES) throw tooMuch(`A picture can be ${MOST_BYTES / 1024} KB at most.`);
  return { shapes: tidy, odd: [...odd] };
}
/** All the words in a picture, for an app that forgot to say them. */
export const wordsIn = (shapes) => shapes.flatMap((s) => (s.group ? wordsIn(s.group) : s.text ? [s.text] : []));
/** A few words that an app which draws shows as text ("I did not hear anything"): as a picture too, large and in the middle,
 *  so that the look does not change for one sentence. null: too many words, or a list to choose from. */
export function fewWords({ top, body }) {
  const said = body.map((l) => seen(l).trim()), lines = said.filter(Boolean), rows = lines.map((l) => Math.ceil(widthOf(l) / 27));
  if (!lines.length || rows.reduce((a, b) => a + b, 0) > 4 || lines.some((l) => /^[>▶►→]/.test(l))) return null;
  const all = rows.reduce((a, b) => a + b, 0), high = 40, head = top && seen(top).trim() ? [{ text: seen(top).trim(), at: [288, 34], size: 22, light: 8, align: 'center', room: 516 }] : [];
  let y = (head.length ? 142 : 128) - ((all - 1) * high) / 2;
  return [...head, ...lines.map((text, i) => { const at = y + ((rows[i] - 1) * high) / 2; y += rows[i] * high; return { text, at: [288, at], size: 30, align: 'center', room: 516, lines: rows[i], light: i ? 11 : 15 }; })];
}
