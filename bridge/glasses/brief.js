// "Brief me on Priya": who or what, the next date, and up to three lines out of the owner's own
// things, each with a sign for where it stands (features/brief.mjs finds them). A swipe shows each find
// on a screen of its own, in full. What comes a moment later is put behind what is there: a line that
// somebody is reading never moves.
import { cut, wrap, inLanguage, pixelsOf, LINE_WIDTH, LINES, PASS } from './text.js';
import { keys } from './menu.js';
import { linesThatFit } from './paint.js';
import { cutsShort } from './pick.js';

const WORDS = {
  en: { min: 'min', lost: 'Not all of it could be fetched.' },
  zh: { min: '分钟', lost: '没有全部取到。' },
  'zh-Hant': { min: '分鐘', lost: '沒有全部取到。' },
};
const NOW = 15, QUIET = 4, EMPTY = 1, LEFT = 16, BESIDE = 64, RIGHT = 560, WIDE = 544;                 // light and places
const KEEP_MS = 10 * 60000, MISSES = 5, LINES_EACH = 6, HOLE = '\uE002';                              // HOLE: where the minutes go in the computer's words

/** How wide a text is painted, a little more than it is: the letters differ from phone to phone. */
const wideAt = (text, size) => [...text].reduce((n, ch) => n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60]/.test(ch) ? size * 1.02 : (pixelsOf(ch) * size) / 15.6), 0);
const linesAt = (text, size, room) => text.split('\n').flatMap((l) => linesThatFit(l.replace(/[^\s\u2e80-\u9fff\uff00-\uffef]{22}(?=\S)/gu, '$& '), (t) => wideAt(t, size) <= room));

/** The last line of a page that goes on. */
function goesOn(line) { let t = [...line]; while (t.length && wideAt(`${t.join('')} ...`, 24) > WIDE) t = t.slice(0, -1); return `${t.join('').trimEnd()} ...`; }

function ring(minutes, [x, y, r], number, [up, down], unit) {
  return [{ circle: [x, y, r], line: EMPTY, width: 8 }, { arc: [x, y, r, 0, Math.max(6, Math.min(360, minutes * 6))], line: NOW, width: 8 },
    { text: String(minutes), at: [x, y - up], size: number, bold: true, light: NOW, align: 'center' }, { text: unit, at: [x, y + down], size: 20, light: QUIET, align: 'center' }];
}
/** The first screen. minutes: until it begins, or null when that is not within the hour. */
export function briefShapes({ title, sub, big, under, notes, more, rows, large }, minutes, unit) {
  // a second line where one is not enough, so that what did not answer is read to the end
  const foot = (text, x = LEFT, room = WIDE) => (!text ? [] : [wideAt(text, 20) > room ? { text, at: [x, 227], size: 20, light: QUIET, room, lines: 2 } : { text, at: [x, 236], size: 20, light: QUIET, room }]);
  const first = { text: big, at: [LEFT, 74], size: 36, bold: true, light: NOW, room: WIDE, lines: 3 };
  if (big) return [cutsShort([first]) ? { ...first, size: 24 } : first,      // "switch it on under ..." is long: smaller, to the end
    ...(under ? [{ text: under, at: [LEFT, 164], size: 24, light: QUIET, room: WIDE, lines: 2 }] : []), ...(notes ? [{ text: notes, at: [LEFT, 222], size: 20, light: QUIET, room: WIDE, lines: 2 }] : [])];
  if (large) {
    const x = minutes === null ? LEFT : 232, room = RIGHT - x;
    return [...(minutes === null ? [] : ring(minutes, [108, 138, 88], 60, [10, 34], unit)), { text: title, at: [x, 84], size: 36, bold: true, light: NOW, room, lines: 3 }, { text: sub, at: [x, notes && wideAt(notes, 20) > room ? 170 : 180], size: 24, light: NOW, room, lines: 2 }, ...foot(notes, x, room)];
  }
  const room = minutes === null ? WIDE : 420, long = wideAt(title, 36) > room;
  return [
    ...(minutes === null ? [] : ring(minutes, [516, 52, 40], 36, [10, 19], unit)),
    { text: title, at: [LEFT, 34], size: long ? 24 : 36, bold: true, light: NOW, room, lines: long ? 2 : 1 }, ...(sub ? [{ text: sub, at: [LEFT, 82], size: 24, light: NOW, room }] : []),
    ...rows.flatMap((r, i) => [{ icon: r.icon, at: [28, 116 + i * 36], size: 24, light: NOW, width: 3 }, { text: r.line, at: [BESIDE, 116 + i * 36], size: 24, light: NOW, room: RIGHT - BESIDE }]),
    ...foot([more, notes].filter(Boolean).join('   ')),
  ];
}
/** One find in full: page { icon, head, lines, short }, and which one of how many. */
export function findShapes({ icon, head, lines, short }, count) {
  return [
    { icon, at: [28, 22], size: 24, light: QUIET, width: 3 }, { text: head, at: [BESIDE, 22], size: 24, light: QUIET, room: count ? 400 : RIGHT - BESIDE }, ...(count ? [{ text: count, at: [RIGHT, 22], size: 24, light: QUIET, align: 'right' }] : []),
    ...(short ? short.map((text, i) => ({ text, at: [LEFT, 90 + i * 46], size: 36, bold: true, light: NOW })) : lines.map((text, i) => ({ text, at: [LEFT, 66 + i * 31], size: 24, light: NOW }))),
  ];
}

export default {
  kind: 'brief',
  create({ open, leave, redraw, isOpen, now, get }) {
    let it = null, asking = false;         // what the computer sent, and { at, since, starts, misses, large }
    const t = () => inLanguage(WORDS, it.lang);
    const put = (v) => { Object.assign(it, v, { starts: v.startsIn === undefined ? null : now() + v.startsIn }); };
    /** Minutes until it begins: null when that is more than an hour off or not known, 0 from then on. */
    const minutes = () => { const n = it.starts === null ? null : Math.ceil((it.starts - now()) / 60000); return n === null || n > 60 ? null : Math.max(0, n); };
    const spoken = () => { const n = minutes(); return n === null ? it.sub : n ? it.live.replace(HOLE, n) : it.on; };
    const first = () => ({ ...it, sub: minutes() === 0 ? it.on : it.sub, rows: it.rows.map((i) => it.items[i]) });
    /** Every find, over as many screens as it needs. The meeting that stands on the first screen in full is not shown twice. */
    const finds = () => it.items.filter((i) => !(it.large && i.text.split('\n')[0] === it.title && linesAt(it.title, 36, RIGHT - 232).length <= 3)).flatMap((i, n, all) => {
      const lines = linesAt(i.text, 24, WIDE), large = linesAt(i.text, 36, WIDE), out = [];
      for (let k = 0; k < lines.length; k += LINES_EACH) {
        const page = lines.slice(k, k + LINES_EACH);
        if (k + LINES_EACH < lines.length) page[page.length - 1] = goesOn(page.at(-1));
        out.push({ ...i, lines: page, short: large.length <= 3 ? large : null, count: all.length > 1 ? `${n + 1}/${all.length}` : '' });      // the pages of one find have one number
      }
      return out;
    });
    const bottom = (n) => (n ? keys(it.lang, 'talk', 'move') : keys(it.lang, 'talk', 'close'));
    const lines = () => {
      const all = finds();
      if (it.at) { const p = all[it.at - 1]; return [`${cut(p.head, LINE_WIDTH - 8)}${p.count ? `   ${p.count}` : ''}`, '', ...p.lines]; }
      if (it.big) { const top = [...wrap(it.big, LINE_WIDTH, 3), ...wrap(it.under, LINE_WIDTH, 2)]; return [...top, ...wrap(it.notes, LINE_WIDTH, LINES - 1 - top.length)]; }      // the last line is for the touches
      const foot = wrap([it.more, it.notes].filter(Boolean).join('   '), LINE_WIDTH, Math.max(2, LINES - 3 - it.rows.length)), sub = spoken();
      return [cut(it.title, LINE_WIDTH), ...(sub ? [cut(sub, LINE_WIDTH)] : []), ...(it.rows.length && foot.length < 2 ? [''] : []), ...it.rows.map((i) => cut(`${it.items[i].row}: ${it.items[i].line}`, LINE_WIDTH)), ...foot];
    };
    const inWords = () => { const top = lines(); return [...top, ...(top.length < 8 ? [''] : []), bottom(finds().length)].join('\n'); };
    async function more() {
      if (!it || it.done || asking || !get) return;
      const mine = it; asking = true;
      try {
        const v = await get(`brief-more?id=${encodeURIComponent(mine.id)}`, 3000);
        if (mine === it) { if (v.gone) { it.done = true; it.notes = t().lost; } else put(v); }
      } catch { if (++mine.misses >= MISSES && mine === it) { it.done = true; it.notes = t().lost; } } finally { asking = false; }
      if (mine === it) redraw();
    }
    return {
      take(tool) {
        it = { lang: tool.lang ?? 'en', at: 0, since: now(), misses: 0 }; put(tool);
        it.large = Boolean(it.done && !it.big && !it.rows.length);          // nothing beside the date, and nothing to come
        return open();
      },
      screen: inWords,
      picture() {
        const all = finds();
        const shapes = it.at ? findShapes(all[it.at - 1], all[it.at - 1].count) : briefShapes(first(), minutes() || null, t().min);
        // why there is nothing, and what did not answer, are read to the end, or else the whole screen is words
        const notices = [it.big, it.under, it.notes, [it.more, it.notes].filter(Boolean).join('   ')];
        return !it.at && cutsShort(shapes.filter((s) => notices.includes(s.text))) ? null : { shapes, bottom: bottom(all.length), words: inWords() };
      },
      words: () => lines().filter(Boolean).join('. '),
      tap: () => PASS,
      up() { it.at = Math.max(0, it.at - 1); },
      down() { it.at = Math.min(finds().length, it.at + 1); },
      empty: () => !it,
      close() { it = null; },
      away() { it = null; },
      forget() { it = null; },
      tick() { if (!it) return; if (now() - it.since < KEEP_MS) { more(); return; } it = null; if (isOpen()) leave(); },
    };
  },
};
