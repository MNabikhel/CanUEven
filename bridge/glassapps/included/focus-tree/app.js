// Focus Tree: a tree grows while you work. Everything is worked out from the kept start time, so the tree goes on
// growing while the app is closed. A finished tree, or a small stump, joins the forest of this week;
// the forests of earlier weeks can still be visited.
const WORDS = {
  en: {
    name: 'Focus Tree', lastWeek: 'Last week', weeksAgo: '{n} weeks ago', newWeek: 'A new week', keysWeeks: 'Tap: a tree   Up: back   Down: week before', keysNewWeek: 'Up: back   Down: week before', minutes: 'minutes', left: 'minutes left', leftOne: 'minute left', seconds: 'seconds left', resting: 'Paused', paused: 'Paused, {n} {u}', until: 'until {t}', rest: 'Your tree waits for you', grown: 'Fully grown', planted: '{n} minutes, planted in your forest',
    stump: 'That is all right', stumpMore: 'A little stump stays. New trees like the spot.', pocket: 'Seed kept', pocketMore: 'Back in your pocket for another time.', forest: 'This week', trees: '{n} trees', tree: '1 tree', noTree: 'Your forest starts here', noTreeMore: 'Each focus time plants one tree', all: '{n} in all', aStump: 'A little stump',
    keysHome: 'Tap: plant   Up: time   Down: forest', keysRun: 'Tap: pause   Swipe: forest', keysRest: 'Tap: go on   Down: stop here', keysDone: 'Tap: a new seed   Swipe: forest', keysStop: 'Tap: go on after all   Swipe: a new seed', keysForest: 'Tap: look at a tree   Swipe: back', keysEmpty: 'Swipe: back',
    hour: 'h', min: 'min', today: 'Today', noToday: 'No tree yet today', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], remind: 'Your tree is fully grown. Time for a break.',
  },
  zh: {
    name: '专注树', lastWeek: '上周', weeksAgo: '{n} 周前', newWeek: '新的一周', keysWeeks: '轻点：看树   上滑：返回   下滑：前一周', keysNewWeek: '上滑：返回   下滑：前一周', minutes: '分钟', left: '分钟后长成', leftOne: '分钟后长成', seconds: '秒后长成', resting: '已暂停', paused: '已暂停，{n} {u}', until: '{t} 长成', rest: '小树在等你', grown: '长成了', planted: '{n} 分钟，已种进你的森林',
    stump: '没关系', stumpMore: '留下一个小树桩，新树会喜欢这里。', pocket: '种子收好了', pocketMore: '放回口袋，下次再种。', forest: '本周', trees: '{n} 棵树', tree: '1 棵树', noTree: '你的森林从这里开始', noTreeMore: '每次专注，种下一棵树', all: '一共 {n} 棵', aStump: '小树桩',
    keysHome: '轻点：种下   上滑：时间   下滑：森林', keysRun: '轻点：暂停   滑动：森林', keysRest: '轻点：继续   下滑：到此为止', keysDone: '轻点：新种子   滑动：森林', keysStop: '轻点：还是继续   滑动：新种子', keysForest: '轻点：看一棵树   滑动：返回', keysEmpty: '滑动：返回',
    hour: '小时', min: '分钟', today: '今天', noToday: '今天还没有树', days: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'], remind: '你的树长成了，休息一下吧。',
  },
  'zh-Hant': {
    name: '專注樹', lastWeek: '上週', weeksAgo: '{n} 週前', newWeek: '新的一週', keysWeeks: '輕點：看樹   上滑：返回   下滑：前一週', keysNewWeek: '上滑：返回   下滑：前一週', minutes: '分鐘', left: '分鐘後長成', leftOne: '分鐘後長成', seconds: '秒後長成', resting: '已暫停', paused: '已暫停，{n} {u}', until: '{t} 長成', rest: '小樹在等你', grown: '長成了', planted: '{n} 分鐘，已種進你的森林',
    stump: '沒關係', stumpMore: '留下一個小樹樁，新樹會喜歡這裡。', pocket: '種子收好了', pocketMore: '放回口袋，下次再種。', forest: '本週', trees: '{n} 棵樹', tree: '1 棵樹', noTree: '你的森林從這裡開始', noTreeMore: '每次專注，種下一棵樹', all: '一共 {n} 棵', aStump: '小樹樁',
    keysHome: '輕點：種下   上滑：時間   下滑：森林', keysRun: '輕點：暫停   滑動：森林', keysRest: '輕點：繼續   下滑：到此為止', keysDone: '輕點：新種子   滑動：森林', keysStop: '輕點：還是繼續   滑動：新種子', keysForest: '輕點：看一棵樹   滑動：返回', keysEmpty: '滑動：返回',
    hour: '小時', min: '分鐘', today: '今天', noToday: '今天還沒有樹', days: ['週一', '週二', '週三', '週四', '週五', '週六', '週日'], remind: '你的樹長成了，休息一下吧。',
  },
};
const TIMES = [15, 25, 45, 60], MINUTE = 60000, STEPS = 120;               // the tree grows in 120 small steps
const GROUND = 222, DIAL = [428, 190, 128];                                 // the sun's way over the sky: middle and radius
const round = (v) => Math.round(v * 10) / 10, clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const fillIn = (text, n) => text.replace('{n}', n);
/** A number from 0 to 1 that is always the same for the same seed and place: each seed has its own tree. */
function chance(seed, place) { let h = Math.imul(seed ^ Math.imul(place + 1, 0x9e3779b1), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// ---- trees ----
// how wide the branches open, how much shorter each one is, how heavy the wood is, how large the leaves are
const KINDS = [
  { open: 0.42, less: 0.78, wood: 1, leaf: 3.6 },                           // a round one
  { open: 0.23, less: 0.80, wood: 0.9, leaf: 3.2 },                         // a tall one
  { open: 0.50, less: 0.77, wood: 1.1, leaf: 4.6, blossom: true },          // one with blossom
  { open: 0.46, less: 0.72, wood: 1.1, leaf: 2.6, hang: true },             // a willow
  { pine: true },
];
const leaf = (x, y, lean, r, fill) => { const a = Math.sin(lean), b = -Math.cos(lean); return { area: [x - a * r * 0.4, y - b * r * 0.4, x + a * r * 1.1 - b * r * 0.95, y + b * r * 1.1 + a * r * 0.95, x + a * r * 2.9, y + b * r * 2.9, x + a * r * 1.1 + b * r * 0.95, y + b * r * 1.1 - a * r * 0.95].map(round), fill }; };
const flower = (x, y, r, fill) => ({ area: Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, l = i % 2 ? r * 0.45 : r; return [round(x + l * Math.sin(a)), round(y - l * Math.cos(a))]; }).flat(), smooth: true, fill });
/** One tree, standing at x, y. grown: 0 (a seed) to 1; light: how bright; deep: how often it branches. */
function tree({ seed, x, y, size, grown: time = 1, light = 1, deep = 6 }) {
  const grown = time ** 0.7;                                                // quick at first: there is soon something to see
  const kind = KINDS[seed % KINDS.length], tall = size * (0.3 + 0.7 * grown ** 0.8), shade = (v) => Math.max(1, Math.round(v * light));
  if (kind.pine) return pine({ seed, x, y, tall: size * (0.14 + 0.81 * grown), size, grown, shade, deep });
  const thin = Math.min(4, deep - 2);                                       // from here on the twigs are one line, out and back
  const back = [], wood = [], leaves = [], leafSize = kind.leaf * (size / 200) ** 0.6 * (deep < 6 ? 1.35 : 1);
  const next = (level) => ((level + 1) / (deep + 1)) * 0.72;                // when the branches after this level begin
  const branch = (x1, y1, lean, long, width, level, place, line) => {
    const from = (level / (deep + 1)) * 0.72, part = clamp((grown - from) / 0.28);      // branches of one level grow at the same time
    if (part <= 0 && level) return;
    const l = long * (level ? 0.25 + 0.75 * part : 1), x2 = x1 + l * Math.sin(lean), y2 = y1 - l * Math.cos(lean);
    if (level > 2 && level < deep && deep > 3 && grown > next(level) + 0.1) leaves.push(leaf(x2, y2, lean + 3 * (chance(seed, place + 1000) - 0.5), leafSize, shade(6 + 5 * chance(seed, place + 2000))));
    if (line) line.push(round(x2), round(y2));
    else {
      const path = [x1, y1, x2, y2].map(round); if (level === thin) line = path;
      wood.push({ path, line: shade(6 + (level * 5) / deep), width: round(Math.max(size > 90 ? 1.6 : 1, width * (level === thin ? 0.7 : 1) * (0.4 + 0.6 * grown))) });
    }
    if (level < deep && grown > next(level)) {
      for (const side of [-1, 1]) {
        const p = place * 2 + (side + 1) / 2, turn = kind.open * (0.7 + 0.6 * chance(seed, p));
        branch(x2, y2, lean + side * turn, long * kind.less * (0.86 + 0.24 * chance(seed, p + 5000)), width * 0.68, level + 1, p, line);
        line?.push(round(x2), round(y2));
      }
      if (level === deep - 2 && deep > 2 && grown > 0.55) back.push({ circle: [x2, y2, tall * 0.13].map(round), fill: 1 });
      return;
    }
    // the end of a branch carries a leaf, a blossom or a hanging twig
    const r = leafSize * (level < deep ? 1.5 : 0.6 + 0.4 * part), bright = shade((kind.blossom ? 6 : 9) + (kind.blossom ? 3 : 6) * chance(seed, place + 9000));
    if (level < 2) for (const side of [-1, 1]) leaves.push({ area: [x2, y2, x2 + side * r * 2, y2 - r * 2.2, x2 + side * r * 4.2, y2 - r * 1.6, x2 + side * r * 2.6, y2 + r * 0.2].map(round), smooth: true, fill: shade(14) });
    else if (kind.hang && level === deep) {
      const down = tall * (0.12 + 0.3 * chance(seed, place + 7000)) * part, away = Math.sign(x2 - x || 1) * tall * 0.05, end = Math.min(y - 8, y2 + down);
      leaves.push({ path: [x2, y2, x2 + away, y2 + (end - y2) * 0.45, x2 + away * 1.1, end].map(round), smooth: true, line: Math.max(1, bright - (deep > 4 ? 3 : 1)), width: size > 90 ? 1.6 : 1 });
      if (deep > 4) leaves.push({ circle: [x2 + away * 1.1, end, leafSize * 0.8].map(round), fill: bright });
    } else if (kind.blossom && time > 0.6 && chance(seed, place + 3000) > 0.6) leaves.push(flower(x2, y2, r * 1.7, shade(15)));
    else leaves.push(leaf(x2, y2, lean, r, bright));
  };
  branch(x, y, (chance(seed, 1) - 0.5) * 0.12, tall * (kind.hang ? 0.29 : 0.24), kind.wood * size * 0.05, 0, 1);
  return [...back, ...wood, ...leaves];
}
function pine({ seed, x, y, tall, size, grown, shade, deep }) {
  const s = [{ path: [x, y, x, y - tall * 0.96].map(round), line: shade(7), width: round(size * 0.035 * (0.4 + 0.6 * grown)) }], rows = deep < 6 ? 4 : 8, there = Math.max(1, Math.ceil(rows * clamp(0.03 + grown)));
  for (let i = there - 1; i >= 0; i--) {                                    // from the lowest branches to the top
    const k = (i + 1) / there, top = y - tall + tall * 0.8 * (i / there), low = Math.min(y - 2, top + (tall * 0.8 / there) * 1.75), wide = tall * 0.32 * k * (0.9 + 0.2 * chance(seed, i)) + size * 0.02;
    s.push({ area: [x, top, x + wide * 0.45, top + (low - top) * 0.62, x + wide, low, x + wide * 0.4, low - 3, x, low + 2, x - wide * 0.4, low - 3, x - wide, low, x - wide * 0.45, top + (low - top) * 0.62].map(round), fill: deep < 6 ? 2 : 1, line: shade(8 + (i % 2) * 3), width: deep < 6 ? 1.2 : 1.8 });
    if (deep >= 6 && grown > 0.45) for (const side of [-0.62, 0.05, 0.66]) if (chance(seed, i * 7 + side * 10 + 50) > 0.35) s.push({ circle: [x + side * wide, low - (1 - Math.abs(side)) * 9 - 2, 2.8].map(round), fill: shade(15) });
  }
  if (grown >= 1 && deep >= 6) s.push({ icon: 'star', at: [x, round(y - tall - 5)], size: 24, line: 15, fill: 15 });
  return s;
}
const oval = (wide, high, more) => ({ area: Array.from({ length: 12 }, (_, i) => [wide * Math.sin(i * Math.PI / 6), high * Math.cos(i * Math.PI / 6)].map(round)).flat(), smooth: true, ...more });
const stump = (x, y, k) => [{ group: [
  { area: [-27, 1, -18, -6, -16, -28, 16, -28, 18, -6, 28, 1, 9, -2, 0, 2, -10, -2], fill: 3, line: 9, width: k > 1 ? 2.5 : 1.4 },
  { group: [oval(16, 6, { fill: 5, line: 13, width: k > 1 ? 2.5 : 1.4 }), ...(k > 1 ? [oval(9.5, 3.4, { line: 10, width: 1.5 }), oval(3.5, 1.2, { fill: 12 })] : [])], at: [0, -28] },
], at: [x, y], scale: k }];

// ---- the land and the sky ----
// Filled areas are bright on the glasses, so the far hills are a line and only the ground glows a little.
const land = [{ path: [0, 214, 90, 206, 210, 216, 330, 204, 460, 214, 576, 202], line: 2, width: 1.5 }, { area: [0, 250, 0, 232, 70, 224, 150, 221, 250, 225, 400, 233, 576, 226, 576, 250], fill: 1 }, { path: [0, 232, 70, 224, 150, 221, 250, 225, 400, 233, 576, 226], line: 7, width: 2 }];
/** The meadow wakes up with the tree: grass, then small flowers. */
const meadow = (seed, grown, light) => Array.from({ length: 16 }, (_, i) => {
  const x = round(14 + i * 36 + 20 * chance(seed, i + 40)), y = round(236 + 14 * chance(seed, i + 60)), high = 4 + 9 * clamp(grown * 2.2 - chance(seed, i + 80)), line = Math.round(7 * light);
  if (grown < 0.08 || high < 5) return [];
  const s = [{ path: [x - 5, y - high * 0.7, x, y, x, y - high, x, y, x + 5, y - high * 0.7].map(round), line, width: 1.6 }];
  return i % 3 === seed % 3 && high > 11 ? [...s, flower(x, y - high - 2, 5, Math.round(13 * light))] : s;
}).flat();
/** Birds that cross the sky from the middle of the time on. */
const birds = (part) => (part < 0.35 || part > 0.8 ? [] : [[0, 0, 9], [-24, 11, 7], [-19, -13, 6]].map(([dx, dy, r]) => { const x = 24 + (part - 0.35) * 560 + dx, y = 34 + 14 * Math.sin(part * 20) + dy; return { path: [x - r, y - r * 0.5, x - r * 0.4, y - r * 0.55, x, y, x + r * 0.4, y - r * 0.55, x + r, y - r * 0.5].map(round), smooth: true, line: 9, width: 2 }; }));
const stars = (seed, many, low = 190) => Array.from({ length: many }, (_, i) => ({ circle: [round(chance(seed, i) * 576), round(6 + chance(seed, i + 300) * low), round(0.7 + chance(seed, i + 600))], fill: 4 + Math.floor(chance(seed, i + 900) * 6) }))
  .filter(({ circle: [x, y] }) => (low < 190 ? x > 505 || y > 84 : x < 290 || y < 46));                                             // none behind the words
const onDial = (part, r = DIAL[2]) => { const a = (part * 160 - 80) * Math.PI / 180; return [round(DIAL[0] + r * Math.sin(a)), round(DIAL[1] - r * Math.cos(a))]; };
const middle = (text, y, size, more) => ({ text: String(text), at: [DIAL[0], y], size, align: 'center', room: 196, ...more });

/** The words of a screen, for glasses that take no pictures: lines of 44 letters, seven at most. */
const inLines = (words) => {
  const room = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0), out = [];
  for (const line of words.split('\n')) { out.push(''); for (const part of line.match(/[^\s\u2e80-\uffef]{1,40}\s*|./gu) ?? []) { if (room((out.at(-1) + part).trimEnd()) > 44) out.push(''); out[out.length - 1] += part; } }
  const kept = out.map((l) => l.trim()).filter(Boolean); if (kept.length > 7) kept.splice(6, kept.length, '...');
  return kept.join('\n');
};
let w, run, forest, minutes, view, seen, undo, drawn, steps, date, said, ago = 0;                // run: { start, minutes, seed, paused }; forest: { all, list: [{ t, m, s, stump }] }; ago: how many weeks back the forest on the display is
const now = (g) => g.now().getTime();
const gone = (g) => (run.paused ?? now(g)) - run.start;                     // milliseconds of work so far
const newSeed = (g) => Math.floor(Math.random() * 1e6) * KINDS.length + ((forest.all + g.now().getDate()) % KINDS.length);       // each time the next kind
/** The Monday a week begins with, `back` weeks before this one. */
const monday = (g, back) => { const d = g.now(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * back); return d.getTime(); };
const inWeek = (g, back) => { const from = monday(g, back), to = monday(g, back - 1); return forest.list.filter((t) => t.t >= from && t.t < to); };
/** The next week before this many that has a tree in it, or 0. */
function before(g, back) { const from = monday(g, back), last = forest.list.filter((t) => t.t < from).at(-1); if (!last) return 0; let k = back + 1; while (monday(g, k) > last.t) k += 1; return k; }
const long = (m) => (m < 60 ? `${m} ${w.min}` : `${Math.floor(m / 60)} ${w.hour}${m % 60 ? ` ${m % 60} ${w.min}` : ''}`);
const count = (n) => (n === 1 ? w.tree : fillIn(w.trees, n));

function plant(g, entry) {
  forest.list = [...forest.list, entry].sort((a, b) => a.t - b.t).slice(-900);          // years of them: about 40 letters each
  if (!entry.stump) forest.all += 1;
  g.save('forest', forest);
}
/** What was kept, as far as it can be read: a damaged tree is left out, and a time from a clock that was wrong begins now. */
function read(g) {
  const seed = (n) => Number.isInteger(n) && n >= 0, time = (t) => t > 0 && t < 8e15 && typeof t === 'number', f = g.load('forest'), r = g.load('run');
  const list = (Array.isArray(f?.list) ? f.list : []).filter((t) => time(t?.t) && t.m >= 0 && t.m <= 1440 && typeof t.m === 'number' && (t.stump || seed(t.s)));
  forest = { all: seed(f?.all) ? f.all : list.filter((t) => !t.stump).length, list, next: seed(f?.next) ? f.next : 0 };
  run = time(r?.start) && Number.isInteger(r.minutes) && r.minutes > 0 && r.minutes <= 1440 && seed(r.seed) && (!r.paused || time(r.paused)) ? r : null;
  if (run?.paused) {                                        // a resting tree has grown for no less than nothing, and has a second or more to go
    const spent = Math.min(Math.max(0, run.paused - run.start), run.minutes * MINUTE - 1000);
    run.paused = Math.min(run.paused, now(g)); run.start = run.paused - spent;
  } else if (run) run.start = Math.min(run.start, now(g));
}
/** Set again when the app is opened: reminders are gone when CanUEven was closed. */
function remind(g) { g.remind(null); if (run && !run.done && !run.paused) g.remind(new Date(run.start + run.minutes * MINUTE), w.remind); }
/** Is the time over, also while the app was closed? Then the tree stands in the forest. */
function settle(g) {
  if (!run || run.done || run.paused || gone(g) < run.minutes * MINUTE) return false;
  run.done = true; g.remind(null); plant(g, { t: run.start + run.minutes * MINUTE, m: run.minutes, s: run.seed }); g.save('run', run);
  return true;
}
/** Plays a few pictures, one after the other; any touch ends it. */
function play(g, from, to, then) {
  clearTimeout(steps);
  const next = (i) => { then(i); if (i < to) steps = setTimeout(() => next(i + 1), 300); };
  next(from);
}

// ---- the screens ----
function home(g) {
  const at = TIMES.indexOf(minutes), size = [118, 145, 172, 196][at], s = [...land, ...tree({ seed: forest.next, x: 150, y: GROUND, size, light: 0.55 })];
  s.push({ circle: [150, 226, 17], line: 5, width: 1.5 }, { circle: [150, 226, 10], line: 9, width: 1.5 }, { area: [150, 217, 155, 226, 150, 233, 145, 226], smooth: true, fill: 15 });
  s.push({ arc: [...DIAL, -80, 80], line: 4, width: 2 });
  TIMES.forEach((t, i) => { const p = [0.06, 0.35, 0.65, 0.94][i], [x, y] = onDial(p); s.push({ circle: [x, y, i === at ? 17 : 14], fill: i === at ? 15 : 0, line: i === at ? 15 : 7, width: 2 }, { text: String(t), at: [x, y + 1], size: 20, bold: i === at, light: i === at ? 0 : 4, align: 'center' }); });
  s.push(middle(minutes, 140, 88, { bold: true }), middle(w.minutes, 194, 24, { light: 10 }));
  g.draw({ shapes: s, bottom: w.keysHome, words: inLines(`${w.name}. ${minutes} ${w.minutes}`) });
}
function growing(g, falling) {
  const part = clamp(gone(g) / (run.minutes * MINUTE)), left = Math.max(0, run.minutes * MINUTE - gone(g)), last = left <= MINUTE, n = last ? Math.ceil(left / 1000) : Math.ceil(left / MINUTE), rest = !!run.paused;
  const grown = Math.floor(part * STEPS) / STEPS, key = `${grown} ${n} ${rest} ${falling}`;
  if (drawn === key) return; drawn = key;                                   // it changes only when something grew
  const s = [...(rest ? stars(run.seed, 40) : stars(run.seed, Math.round(clamp((part - 0.7) / 0.3) * 40))), ...land, ...meadow(run.seed, grown, rest ? 0.6 : 1), ...(rest ? [] : birds(part))];
  if (falling !== undefined) s.push({ path: [150, 30, 150, 60 + falling * 50], line: 4, dash: [3, 8] }, { area: [150, 60, 157, 74, 150, 84, 143, 74].map((v, i) => (i % 2 ? v + falling * 50 : v)), smooth: true, fill: 15 });
  else s.push(...tree({ seed: run.seed, x: 150, y: GROUND, size: 200, grown: Math.max(0.02, grown), light: rest ? 0.5 : 0.75 + 0.25 * grown }));
  const spot = onDial(part);
  s.push({ arc: [...DIAL, -80, 80], line: 4, width: 2, dash: [1, 7] });
  if (part > 0.13) s.push({ arc: [...DIAL, -80, round(-80 + 160 * part)], line: rest ? 5 : 9, width: 3 });
  if (rest) s.push({ circle: [...spot, 17], fill: 0 }, { icon: 'moon', at: spot, size: 34, line: 15, fill: 12 });
  else s.push({ circle: [...spot, 21], fill: 0 }, { circle: [...spot, 10], fill: 15 }, { group: Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return { path: [14 * Math.sin(a), 14 * Math.cos(a), 18 * Math.sin(a), 18 * Math.cos(a)].map(round), line: 13, width: 2 }; }), at: spot });
  const unit = last ? w.seconds : n === 1 ? w.leftOne : w.left;
  s.push(middle(n, 136, 88, { bold: true, light: rest ? 9 : 15 }), middle(unit, 192, 24, { light: 10 }), ...(rest ? [middle(w.resting, 24, 26, { bold: true })] : []));
  g.draw({ shapes: s, bottom: rest ? w.keysRest : w.keysRun, words: inLines(`${w.name}. ${rest ? `${fillIn(w.paused, n).replace('{u}', unit)}. ${w.rest}` : `${n} ${unit}`}`) });
}
function done(g, glow = 3) {
  const s = [...stars(run.seed, 36), ...land, ...meadow(run.seed, 1, 1)], sparks = [[42, 52], [60, 128], [262, 70], [250, 150], [98, 26], [218, 24], [28, 176], [280, 188]];
  s.push(...tree({ seed: run.seed, x: 150, y: GROUND, size: 200 }));
  sparks.slice(0, 2 + glow * 2).forEach(([x, y], i) => { const r = 5 + ((i + glow) % 3) * 3; s.push({ path: [x - r, y, x + r, y], width: 1.6 }, { path: [x, y - r, x, y + r], width: 1.6 }); });
  s.push({ circle: [DIAL[0], 68, 32], line: 15, width: 3 }, { icon: 'check', at: [DIAL[0], 69], size: 38, width: 4 });
  s.push({ text: w.grown, at: [DIAL[0], 131], size: 36, bold: true, align: 'center', room: 270 }, { text: fillIn(w.planted, run.minutes), at: [DIAL[0], 178], size: 20, light: 4, align: 'center', room: 230, lines: 2 });
  g.draw({ shapes: s, bottom: w.keysDone, words: inLines(`${w.grown}. ${fillIn(w.planted, run.minutes)}`) });
}
function stopped(g) {
  const s = [...stars(5, 30), ...land], [title, more] = undo.short ? [w.pocket, w.pocketMore] : [w.stump, w.stumpMore];
  if (undo.short) s.push({ circle: [150, 150, 50], line: 6, width: 2 }, { circle: [150, 150, 64], line: 3, width: 2 }, { area: [150, 118, 168, 152, 150, 182, 132, 152], smooth: true, fill: 13 });
  else s.push(...stump(150, 224, 2.4), { path: [194, 218, 197, 200, 194, 182], smooth: true, line: 15, width: 3 }, { area: [194, 183, 206, 180, 220, 166, 202, 167], smooth: true, fill: 15 }, { area: [194, 183, 181, 174, 181, 160, 192, 168], smooth: true, fill: 15 });
  s.push({ text: title, at: [DIAL[0], 104], size: 36, bold: true, align: 'center', room: 280 }, { text: more, at: [DIAL[0], 164], size: 20, light: 4, align: 'center', room: 250, lines: 3 });
  g.draw({ shapes: s, bottom: w.keysStop, words: inLines(`${title}. ${more}`) });
}
/** says: another title and line than those of the week, for a question about today. Answers both as a sentence. */
function week(g, says = null) {
  if (seen >= inWeek(g, ago).length) seen = null;                           // a new week has begun
  const all = inWeek(g, ago), earlier = before(g, ago), trees = all.filter((t) => !t.stump), total = trees.reduce((n, t) => n + t.m, 0), today = ago ? -1 : (g.now().getDay() + 6) % 7, s = [...stars(11, 34, 120), { circle: [528, 40, 17], fill: 11 }, { circle: [535, 35, 15], fill: 0 }];
  s.push({ path: [0, 168, 80, 146, 170, 170, 280, 140, 390, 168, 480, 144, 576, 166], smooth: true, line: 2, width: 1.5 }, { area: [0, 250, 0, 214, 140, 206, 300, 212, 440, 205, 576, 212, 576, 250], fill: 1 }, { path: [0, 214, 140, 206, 300, 212, 440, 205, 576, 212], line: 6, width: 2 });
  if (!trees.length) for (const [i, x] of [[0, 90], [4, 205], [1, 330], [2, 460]]) s.push(...tree({ seed: 40 + i, x, y: 214, size: 92, deep: 4, light: 0.3 }));
  const deep = all.length > 30 ? 2 : all.length > 14 ? 3 : all.length > 4 ? 4 : 5, day = (t) => (new Date(t.t).getDay() + 6) % 7;
  const placed = all.map((t, i) => {                                        // each day has its own strip of land
    const same = all.filter((o) => day(o) === day(t)), k = same.indexOf(t), across = same.length > 1 ? (k / (same.length - 1) - 0.5) * Math.min(52, same.length * 22) : 0;
    return { t, i, x: round(clamp(46 + day(t) * 81 + across, 38, 538)), y: 214 + (k % 2) * 10 };
  });
  const at = placed.find((p) => p.i === seen);                              // the moon shines on the chosen one
  if (at) s.push({ area: [518, 60, 536, 62, at.x + 44, at.y + 4, at.x - 44, at.y + 4], fill: 1 });
  for (const { t, i, x, y } of placed.slice(-60).sort((a, b) => (a.i === seen) - (b.i === seen) || a.y - b.y)) {
    const chosen = seen === i, size = (80 + t.m * 0.9) * (all.length > 16 ? 0.8 : 1);
    if (chosen) s.push({ group: [oval(46, 9, { fill: 2, line: 9, width: 2 })], at: [x, y + 1] });
    s.push(...(t.stump ? stump(x, y, chosen ? 0.9 : 0.55) : tree({ seed: t.s, x, y, size, deep, light: seen === null || chosen ? 1 : 0.4 })));
  }
  w.days.forEach((d, i) => s.push({ text: d, at: [44 + i * 81, 239], size: 20, light: i === today ? 15 : 9, bold: i === today, align: 'center' }));
  const one = seen === null ? null : all[seen];
  const name = ago === 0 ? w.forest : ago === 1 ? w.lastWeek : fillIn(w.weeksAgo, ago), last = inWeek(g, 1).filter((t) => !t.stump).length;
  const title = says ? says[0] : one ? (one.stump ? w.aStump : `${one.m} ${w.minutes}`) : trees.length ? count(trees.length) : ago ? w.aStump : forest.all ? w.newWeek : w.noTree;
  const more = says ? says[1] : one ? `${w.days[day(one)]} ${g.time(one.t)}` : trees.length ? `${name}, ${long(total)}` : ago ? name : !forest.all ? w.noTreeMore : last ? `${w.lastWeek}: ${count(last)}` : fillIn(w.all, forest.all);
  s.push({ text: title, at: [16, 30], size: 36, bold: true, room: 460 }, { text: more, at: [16, 64], size: 20, light: 4, room: 420 });
  if (!one && more !== fillIn(w.all, forest.all) && forest.all > trees.length) s.push({ text: fillIn(w.all, forest.all), at: [494, 40], size: 20, light: 4, align: 'right' });
  g.draw({ shapes: s, bottom: all.length ? (earlier ? w.keysWeeks : w.keysForest) : earlier ? w.keysNewWeek : w.keysEmpty, words: inLines(`${title}. ${more}`) });
  return `${title}. ${more}`;
}
/** The line on the first screen of the glasses while a tree grows behind it. */
function leave(g) {
  const on = run && !run.done, end = on && run.start + run.minutes * MINUTE, left = on ? Math.max(1, Math.ceil((end - run.start - gone(g)) / MINUTE)) : 0;
  const text = !on ? '' : run.paused ? fillIn(w.paused, left).replace('{u}', left === 1 ? w.leftOne : w.left) : w.until.replace('{t}', g.time(end));
  if (text !== said) { said = text; g.home(text || null, on && !run.paused ? end : null); }
}
function draw(g) {
  leave(g);
  clearTimeout(steps); drawn = null; date = g.now().getDate();
  picture(g);
}
function picture(g) {
  ({ home, run: growing, done, stopped, forest: week })[view](g);
}
const back = () => (run ? (run.done ? 'done' : 'run') : 'home');
/** The trees of today, over the forest of the week they stand in. */
function today(g) {
  const day = g.now().toDateString(), list = forest.list.filter((t) => !t.stump && new Date(t.t).toDateString() === day);
  return week(g, [list.length ? count(list.length) : w.noToday, list.length ? `${w.today}, ${long(list.reduce((n, t) => n + t.m, 0))}` : forest.all ? fillIn(w.all, forest.all) : w.noTreeMore]);
}
function fresh(g) { run = null; undo = null; g.save('run', null); forest.next = newSeed(g); g.save('forest', forest); view = 'home'; }
function finish(g) { leave(g); view = 'done'; play(g, 0, 3, (i) => done(g, i)); }

function load(g) {
  w = WORDS[g.lang] ?? WORDS.en; read(g); minutes = g.load('minutes', 25); seen = null;
  if (!TIMES.includes(minutes)) minutes = 25;
  if (!run && !forest.next) forest.next = 100 + newSeed(g);
}
function sow(g, m) { run = { start: now(g), minutes: m, seed: forest.next }; g.save('run', run); remind(g); view = 'run'; drawn = null; leave(g); }

app({
  start(g) {
    load(g);
    if (settle(g)) return finish(g);
    if (run?.done) fresh(g);                                                // seen before: a new seed is ready
    if (run) remind(g);
    view = back(); draw(g);
  },
  tap(g) {
    if (settle(g)) return finish(g);
    if (view === 'home') {
      g.save('minutes', minutes); sow(g, minutes);
      return play(g, 0, 3, (i) => growing(g, i < 3 ? i : undefined));
    }
    if (view === 'forest') { const n = inWeek(g, ago).length; seen = n && seen !== 0 ? (seen ?? n) - 1 : null; }       // the newest first, then the whole forest again
    else if (view === 'run' && run.paused) go(g);
    else if (view === 'run') { run.paused = now(g); g.save('run', run); remind(g); }
    else if (view === 'done') fresh(g);
    else if (view === 'stopped') { run = undo.run; if (!undo.short) { forest.list = forest.list.filter((t) => t !== undo.entry); g.save('forest', forest); } undo = null; go(g); view = 'run'; }
    draw(g);
  },
  /** "Start focus tree for 25 minutes", "how many trees did I grow today", with no app open. */
  said(g, words, found) {
    load(g); settle(g);
    if (found.ask && /today|今天/.test(found.say)) return today(g);
    if (found.ask && /this week|周|星期/.test(found.say)) return week(g);
    if (!found.ask && /stop|停止/.test(found.say)) {                                      // as with a pause and a swipe down; with none that grows it is not mine
      if (!run || run.done) return false;
      run.paused ??= now(g); view = 'run'; swipe(g, false); return remind(g);
    }
    if (!found.ask) {
      const m = Math.round(found.number ?? minutes);
      if (!(m >= 1 && m <= 240)) return false;
      if (run?.done) fresh(g);
      if (!run) sow(g, m);                                                   // one that grows already goes on
    }
    view = back(); picture(g);
    return undefined;
  },
  up(g) { swipe(g, true); },
  down(g) { swipe(g, false); },
  tick(g) {
    if (settle(g)) { seen = null; return finish(g); }
    if (view === 'run' && !run.paused && now(g) - run.start > 1500) growing(g);
    else if (view === 'forest' && g.now().getDate() !== date) draw(g);
  },
});
/** Goes on after a rest: the start moves by as long as the rest was. */
function go(g) { run.start += now(g) - run.paused; run.paused = null; g.save('run', run); remind(g); }
function swipe(g, up) {
  if (settle(g)) return finish(g);
  if (view === 'home' && up) { minutes = TIMES[(TIMES.indexOf(minutes) + 1) % TIMES.length]; g.save('minutes', minutes); }
  else if (view === 'forest') { seen = null; ago = up ? 0 : before(g, ago); if (!ago) view = back(); }
  else if (view === 'stopped') fresh(g);
  else if (view === 'run' && run.paused && !up) {                           // stopping keeps a stump, but not for a start by mistake
    undo = { run, short: gone(g) < MINUTE, entry: { t: now(g), m: Math.floor(gone(g) / MINUTE), s: run.seed, stump: true } };
    if (!undo.short) plant(g, undo.entry);
    run = null; g.save('run', null); view = 'stopped';
  } else { seen = null; ago = 0; view = 'forest'; }
  draw(g);
}
