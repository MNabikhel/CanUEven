// "How does rain form?": an answer as a picture that grows while the model writes it (features/shape.mjs).
// Three shapes, laid out by fixed rules: a chain and a line stand in a row on top with the words under it, a
// circle stands at the left with the words beside it. Only the station we are at is bright and has its
// words; the others are quiet signs. A swipe moves, and the last swipe shows all of it with every name.
import { PASS, cut, wrap, cutDots, page, atTheEnd, inLanguage, pixelsOf, LINE_WIDTH } from './text.js';
import { LINE } from './draw.js';
import { linesThatFit } from './paint.js';
import { canPaint, picture } from './pick.js';
import { fitted } from './scenes.js';

const WORDS = {
  en: { keys: 'Tap: ask   Swipe: move', ai: 'By the AI, can be wrong', broken: 'The rest did not arrive.', more: 'There was more than fits.', writing: 'More is coming...', closed: 'The picture is closed.' },
  zh: { keys: '轻点：提问   滑动：移动', ai: '由 AI 编写，可能有错', broken: '后面的没有收到。', more: '后面还有，放不下。', writing: '后面的还在写……', closed: '图已关闭。' },
  'zh-Hant': { keys: '輕點：提問   滑動：移動', ai: '由 AI 編寫，可能有錯', broken: '後面的沒有收到。', more: '後面還有，放不下。', writing: '後面的還在寫……', closed: '圖已關閉。' },
};
const MOST = 7, EDGE = 16, WIDE = 544;     // the left edge of everything, and what is right of it
const NOW = 15, REST = 4, WAY = 2, STEP = 80;   // the station we are at, the others, the way between them; from one station of a row to the next
const BIG = 60, SMALL = 34;                     // the sign we are at is nearly twice the others: seen before anything is read
const RING = { side: 216, mid: 108, r: 80, big: 52, small: 32 };

const text = (x, y, w, h, words, dim = false) => ({ x, y, w, h: h * LINE + 2, text: words, dim });
/** A sentence on lines of the display's own letters; no Chinese line begins with its full stop. */
function lay(words, dots, most) {
  const chinese = /[\u3400-\u9fff]/.test(words), at = (room) => linesThatFit(words, (t) => pixelsOf(t) <= room);
  let lines = at(dots);
  // no two or three characters alone on the last line
  if (chinese) for (let room = dots - 20; lines.length > 1 && [...lines.at(-1)].length < 5 && room > dots * 0.6; room -= 20) { const closer = at(room); if (closer.length > lines.length) break; lines = closer; }
  return [...lines.slice(0, most - 1), ...(lines.length >= most ? [lines.slice(most - 1).join(chinese ? '' : ' ')] : [])].map((l) => cutDots(l, dots)).join('\n');
}
/** A sign. A station without one has its number, or among signs, where a number would look like a quantity, a dot. */
const sign = (s, i, x, y, size, light, all) => (s.icon ? { icon: s.icon, at: [x, y], size, width: size / 12, light } : all.some((o) => o.icon) ? { circle: [x, y, size / 6], fill: light } : { text: String(i + 1), at: [x, y + 1], size: size * 0.9, bold: true, align: 'center', light });
/** Three small dots: there is more to come. */
const coming = (x, y) => [-9, 0, 9].map((d) => ({ circle: [x + d, y, 2.5], fill: REST }));
const arrow = (x, y, turn, light = WAY, k = 1) => ({ group: [{ path: [-4 * k, -6 * k, 4 * k, 0, -4 * k, 6 * k], line: light, width: light === NOW ? 4 : 3 }], at: [x, y], turn });

function rowShapes({ stations, at, writing }) {
  // the arrow that leads on from where we are is lit: what comes next
  return [...stations.flatMap((s, i) => [...(i ? [arrow(44 + i * STEP - STEP / 2, 40, 0, i === at + 1 ? NOW : WAY)] : []), sign(s, i, 44 + i * STEP, 40, i === at ? BIG : SMALL, i === at ? NOW : REST, stations)]),
    ...(writing && stations.length < MOST ? coming(44 + stations.length * STEP - 8, 40) : [])];
}
/** What stands over a dot: a long date only as its year. The whole date is then said with the sentence. */
const LONG = 62;
function yearOnly(year) {
  if (pixelsOf(year) <= LONG) return year;
  // "70,000 years ago" is "70k ago": its last three figures alone would say "000"
  const ago = year.match(/(\d[\d,]*(?:\.\d+)?)\s*(thousand|million|billion)?\s*years? ago/i);
  if (ago) {
    const n = Number(ago[1].replace(/,/g, '')) * ({ thousand: 1e3, million: 1e6, billion: 1e9 }[ago[2]?.toLowerCase()] ?? 1);
    const [size, letter] = [[1e9, 'B'], [1e6, 'M'], [1e3, 'k'], [1, '']].find(([s]) => n >= s) ?? [1, ''];
    return `${Number((n / size).toPrecision(3))}${letter} ago`;
  }
  // "约100万年前" is "100万年前", and "10000年前" stays one: the figures alone would say 100, or a year
  const before = /年前(?![后後])/.test(year), many = year.match(/(?:公元前|前)?(?<![\d,.])\d[\d,.]*\s*[万萬亿億](?=年|\s*[-–—~～至到])/)?.[0] ?? (before ? year.match(/(?<![\d,.])\d[\d,]*(?=年前|\s*[-–—~～至到])/)?.[0] : '');
  if (many) return `${many}年${before ? '前' : ''}`.replace('公元前', '前');   // 公元前 is 前 over a dot, so that the dates beside it show too
  const both = year.match(/(?<![\d,])(\d[\d,]*)\s*(?:[-–—]|to\b)\s*\d[\d,]*\s*(BCE?)\b/);           // "800-500 BC": the first is BC too
  return both ? `${both[1]} ${both[2]}` : year.replace('公元前', '前').match(/(?:公元前|前|AD )?(?<![\d,])(?:\d{1,3}(?:,\d{3})+|\d{3,}|\d{1,2}(?= ?BC))(?:s|年代?| ?BCE?\b)?/)?.[0] ?? year;
}
const dateSaid = ({ year }) => (year && yearOnly(year) !== year ? year : '');
/** The years over a line of dots: beside each other, smaller, at two heights, or only the one we are at, whichever is the first where none touch. */
function lineShapes({ stations, at, writing }) {
  const n = stations.length, x = (i) => 44 + i * STEP, y = 64;
  const place = (size) => stations.map((s, i) => { const t = yearOnly(s.year), half = (pixelsOf(t) * size) / 34; return { t, i, half, mid: Math.min(EDGE + WIDE - half, Math.max(EDGE + half, x(i))) }; });
  const free = (row) => row.every((a, k) => !k || a.mid - a.half - row[k - 1].mid - row[k - 1].half >= 10), dated = (row) => row.filter((p) => p.t);
  const ways = [[24, false], [20, false], [20, true]].map(([size, two]) => ({ size, two, row: dated(place(size)) }));
  const way = ways.find(({ row, two }) => (two ? [0, 1].every((k) => free(row.filter((p) => p.i % 2 === k))) : free(row))) ?? { size: 20, two: false, row: dated(place(20)).filter((p) => p.i === at) };
  const years = way.row.map(({ t, i, mid }) => ({ text: t, at: [mid, way.two && i % 2 ? 13 : 38], size: way.size, bold: true, align: 'center', light: i === at ? NOW : REST }));
  return [...years, ...(n > 1 ? [{ path: [x(0), y, x(n - 1), y], line: WAY, width: 3 }] : []), ...(at > 0 ? [{ path: [x(0), y, x(at), y], line: NOW, width: 6 }] : []),
    ...stations.map((_, i) => ({ circle: [x(i), y, i === at ? 11 : 5], fill: i <= at ? NOW : REST })), ...(writing && n < MOST ? coming(x(n) - 8, y) : [])];
}
/** Signs round a ring with arrows between them. slots: for how many there is room; closed once all are there. all: evenly lit. */
function ringShapes({ stations, at, writing, slots, all = false }) {
  const n = stations.length, { mid, r, big, small } = RING, each = 360 / slots;
  const size = (i) => (all ? 38 : i === at ? big : small), free = (i) => ((size(i % slots) / 2 + 8) / r) * (180 / Math.PI);
  const place = (deg) => [mid + r * Math.sin((deg * Math.PI) / 180), mid - r * Math.cos((deg * Math.PI) / 180)];
  const between = (i) => { const from = i * each + free(i), to = (i + 1) * each - free(i + 1), end = place(to), light = i === at ? NOW : WAY; return [{ arc: [mid, mid, r, from, Math.max(from, to - 2)], line: light, width: i === at ? 4 : 3 }, arrow(end[0], end[1], to, light, 0.9)]; };
  return [...stations.flatMap((s, i) => [...(i < n - 1 || !writing ? between(i) : []), sign(s, i, ...place(i * each), size(i), all || i === at ? NOW : REST, stations)]), ...(writing && n < slots ? coming(...place(n * each)) : [])];
}
/** While it is written the ring keeps room for as many as the model said there will be, so that nothing jumps. */
const slotsOf = ({ stations, writing, of }) => (writing ? Math.min(MOST, Math.max(stations.length + 1, of || 5)) : stations.length);

/** One station bright, with its words. */
export function stationScene({ kind, title, stations, at, writing, of, note = '', keys, words }) {
  const s = stations[at], ring = kind === 'circle', room = ring ? 324 : WIDE, x = ring ? 232 : EDGE, count = writing ? '' : `   ${at + 1}/${stations.length}`, end = note && `   ${note}`;
  const named = fitted(s.name, room, ring ? [[36, 1], [24, 2]] : [[36, 1], [24, 1]]), [size, lines] = named.fits ? [named.size, named.lines] : [0, 0], date = kind === 'line' ? dateSaid(s) : '', said = [date && `${date}:`, size ? '' : `${s.name}.`, s.text].filter(Boolean).join(' ');   // a name too long for its place stands whole under it
  const name = { text: s.name, at: [ring ? 0 : EDGE, ring ? 32 : 24], size: size || 24, bold: true, room, lines: lines || (ring ? 2 : 1) };
  const it = { stations, at, writing, slots: slotsOf({ stations, writing, of }) };
  return {
    words, page: ring ? 'ring' : 'row',
    texts: [text(EDGE, 4, 552, 1, `${cutDots(title, 540 - pixelsOf(count + end))}${count}${end}`, true), text(x, ring ? 52 : 128, room + 4, 1, cutDots(s.name, room - 4)),
      text(x, ring ? 104 : 168, room + 8, ring ? 5 : 3, lay(said, room - 2, ring ? 5 : 3)), text(EDGE, 256, 552, 1, keys, true)],
    // the name goes first: until it is there the name of the station before stands over the new sentence
    pictures: ring ? [picture(x, 36, 336, 64, [name]), picture(0, 34, RING.side, RING.side, ringShapes(it))]
      : [picture(0, 118, 576, 48, [name]), picture(0, 34, 576, 80, kind === 'line' ? lineShapes(it) : rowShapes(it))],
  };
}
/** All of it at once, evenly lit, with every name and no sentence. */
export function wholeScene({ kind, title, stations, note, keys, words }) {
  const n = stations.length, high = n * LINE, ring = kind === 'circle', top = ring ? Math.round(142 - high / 2) : 44, mid = (i) => i * LINE + LINE / 2;
  const years = kind === 'line' && Math.max(...stations.map((s) => pixelsOf(s.year))) <= 126;
  const names = stations.map((s) => (kind === 'line' && !years && s.year ? `${s.year}   ${s.name}` : s.name)), x = ring ? 268 : years ? 200 : 64, w = 560 - x;
  const small = stations.map((s, i) => sign(s, i, 14, mid(i), 22, NOW, stations));
  return {
    words, page: `whole ${n}`,
    texts: [text(EDGE, 4, 552, 1, [cutDots(title, note ? 300 : 540), note].filter(Boolean).join('   '), true), ...(years ? [text(64, top, 134, n, stations.map((s) => s.year || ' ').join('\n'))] : []),
      text(x, top, w + 4, n, names.map((t) => cutDots(t, w)).join('\n')), text(EDGE, 256, 552, 1, keys, true)],
    pictures: ring ? [picture(0, 34, RING.side, RING.side, ringShapes({ stations, at: -1, writing: false, slots: n, all: true })), picture(232, top, 28, high, small)]
      : [picture(EDGE, top, 28, high, kind === 'line' ? [{ path: [14, mid(0), 14, mid(n - 1)], line: REST, width: 3 }, ...stations.map((_, i) => ({ circle: [14, mid(i), 5], fill: NOW }))] : small)],
  };
}

export default {
  kind: 'shape',
  create({ open, get, redraw, tell }) {
    // at: the station that is bright; as many as there are: the whole picture
    let it = null, asking = false;
    const same = (a, b) => a && b && a.name === b.name && a.year === b.year;
    const drop = () => { if (it?.writing) Promise.resolve(get(`shape-more?id=${encodeURIComponent(it.id)}&stop=1`)).catch(() => {}); it = null; };
    const last = () => it.stations.length - (it.writing ? 1 : 0);          // the whole of it is shown once it is whole
    const go = (n) => { it.at = Math.max(0, Math.min(last(), n)); };
    async function more() {
      if (!it?.writing || asking) return;
      const mine = it;
      asking = true;
      try {
        const got = await get(`shape-more?id=${encodeURIComponent(mine.id)}`);
        if (got.stations?.length >= mine.stations.length) {
          const here = mine.stations[mine.at], now = got.stations.findIndex((s) => same(s, here));   // a year from before can have come in front of it
          mine.stations = got.stations; mine.of = got.of; mine.title = got.title || mine.title;
          if (now >= 0) mine.at = now;
        }
        mine.writing = !got.done; mine.broken = Boolean(got.broken); mine.more = Boolean(got.more); mine.misses = 0;
      } catch { if (++mine.misses >= 5) { mine.writing = false; mine.broken = true; } } finally { asking = false; }
      if (mine === it) redraw();
    }
    return {
      empty: () => !it,
      take(tool) {
        if (tool.do === 'go') { if (!it) return tell('...'); go(tool.by ? it.at + tool.by : tool.to === 'last' ? it.stations.length - 1 : tool.to - 1); return open(); }
        if (tool.do === 'stop') { const t = inLanguage(WORDS, it?.lang ?? tool.lang); drop(); return tell(t.closed); }
        if (tool.do === 'show') return it ? open() : tell('...');
        drop();
        it = { lang: tool.lang, since: tool.since, id: tool.id, writing: Boolean(tool.id), broken: Boolean(tool.broken), more: Boolean(tool.more), misses: 0, title: tool.title, kind: tool.shape, of: tool.of, stations: tool.stations, at: 0 };
        return open();
      },
      screen() {
        const t = inLanguage(WORDS, it.lang), { stations, at, kind, title, writing, of } = it, n = stations.length, keys = atTheEnd(t.keys, t.ai), note = it.broken ? t.broken : it.more && !writing ? t.more : '';
        if (at >= n) {
          const words = page([cut(title), ...stations.map((s, i) => cut(`${s.year || `${i + 1}.`} ${s.name}`))].slice(0, 8), [t.keys]);
          return canPaint() ? wholeScene({ kind, title, stations, note, keys, words }) : words;
        }
        // how many there are so far stands in the words too: a screen is drawn again only when its words change
        const s = stations[at], words = page([cut(`${title}   ${at + 1}/${n}${writing ? '...' : ''}`), '', ...wrap([s.year, s.name].filter(Boolean).join('  '), LINE_WIDTH, 2), ...wrap(s.text, LINE_WIDTH, 3)], [note || (writing && at === n - 1 ? t.writing : t.ai), t.keys]);
        return canPaint() ? stationScene({ kind, title, stations, at, writing, of, note, keys, words }) : words;
      },
      tap: () => PASS,
      up: () => go(it.at - 1), down: () => go(it.at + 1),
      close: drop, forget: drop,
      comesBack: () => Boolean(it),
      keeps: () => it?.title ?? '',
      // it travels in a header, so it is kept short
      about: () => (it ? { kind: 'shape', since: it.since, title: it.title.slice(0, 80), stations: it.stations.map(({ year, name, text: said }) => ({ year, name, text: said.slice(0, 160) })), at: it.at < it.stations.length ? it.at : -1 } : null),
      tick() { more(); },
    };
  },
};
