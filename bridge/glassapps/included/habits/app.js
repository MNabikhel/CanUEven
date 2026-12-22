// My Habits: each habit is a ring for today and a sky of stars for the last five weeks. A tap closes the ring and
// lights today's star, and the next open one comes by itself; swiped back to it, a tap takes it back. A day without a star is only a small dot: nothing is ever lost.
// A habit that was let go keeps its stars: it waits behind "A new habit", and comes back when it is said again.
const WORDS = {
  en: {
    open: 'Today is open', done: 'Done today', first: 'Your first star is waiting', row: '{n} days in a row', stars: '{n} stars in five weeks', star: '1 star in five weeks', days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    sky: 'Today', skyAll: 'All done today', of: '{n} of {m} done', hello: 'One small habit', helloMore: 'Each day you do it lights a star', hint: 'Say one habit, like: read ten pages', hintOne: 'A new one, like: read ten pages. Or say: let it go', more: 'A new habit', moreText: 'Room for {n} more', moreOne: 'Room for one more', idea: 'How about this one?', keep: 'Is this right?', silent: 'I did not hear that', twice: 'You have this one',
    rest: 'Let a habit go', restText: 'Room for something new', restAsk: 'Let this one go?', gone: 'Gone for now', goneMore: 'Its {n} stars are kept for you', goneNone: 'You can bring it back', old: 'It still has {n} stars', oldNone: 'You had this one before',
    keysOpen: 'Tap: done   Swipe: next', keysDone: 'Tap: undo   Swipe: next', keysSky: 'Tap: go to an open one   Swipe: next', keysSkyAll: 'Swipe: see each one', keysHello: 'Tap: say yours   Swipe: ideas', keysIdea: 'Tap: take it   Swipe: another idea', keysAdd: 'Tap: say it   Swipe: next', keysKeep: 'Tap: keep it   Swipe: no, leave it', keysRest: 'Tap: choose one   Swipe: next', keysPick: 'Tap: let it go   Up: keep   Down: next', keysPickOne: 'Tap: let it go   Swipe: keep it', keysGone: 'Tap: bring it back   Swipe: go on', keysOld: 'Tap: bring it back   Swipe: next', keysClosing: 'Swipe: next', hearing: 'Listening', keysHear: 'Speak now',
    ideas: ['Drink a glass of water', 'Read ten pages', 'Go for a walk', 'Call someone I like', 'Tidy for five minutes', 'Play some music'],
  },
  zh: {
    open: '今天还没做', done: '今天完成了', first: '第一颗星在等你', row: '连续 {n} 天', stars: '五周里有 {n} 颗星', star: '五周里有 1 颗星', days: ['一', '二', '三', '四', '五', '六', '日'],
    sky: '今天', skyAll: '今天全部完成', of: '完成 {n} / {m}', hello: '一个小习惯', helloMore: '每做一天，就点亮一颗星', hint: '说一个习惯，比如：读十页书', hintOne: '说一个新的，比如：读十页书。或者说：放下它', more: '新习惯', moreText: '还能加 {n} 个', moreOne: '还能加一个', idea: '这个怎么样？', keep: '是这个吗？', silent: '没听清', twice: '已经有这个了',
    rest: '放下一个习惯', restText: '给新的留点地方', restAsk: '放下这个吗？', gone: '先放下了', goneMore: '它的 {n} 颗星为你留着', goneNone: '随时可以找回来', old: '它还有 {n} 颗星', oldNone: '以前有过的习惯',
    keysOpen: '轻点：完成   滑动：下一个', keysDone: '轻点：撤回   滑动：下一个', keysSky: '轻点：去做下一个   滑动：看每一个', keysSkyAll: '滑动：看每一个', keysHello: '轻点：说出来   滑动：看点子', keysIdea: '轻点：就它   滑动：换一个', keysAdd: '轻点：说出来   滑动：下一个', keysKeep: '轻点：留下   滑动：不要', keysRest: '轻点：选一个   滑动：下一个', keysPick: '轻点：放下   上滑：留着   下滑：下一个', keysPickOne: '轻点：放下   滑动：留着', keysGone: '轻点：找回来   滑动：继续', keysOld: '轻点：找回来   滑动：下一个', keysClosing: '滑动：下一个', hearing: '正在听', keysHear: '请说',
    ideas: ['喝一杯水', '读十页书', '散散步', '给喜欢的人打电话', '收拾五分钟', '听听音乐'],
  },
  'zh-Hant': {
    open: '今天還沒做', done: '今天完成了', first: '第一顆星在等你', row: '連續 {n} 天', stars: '五週裡有 {n} 顆星', star: '五週裡有 1 顆星', days: ['一', '二', '三', '四', '五', '六', '日'],
    sky: '今天', skyAll: '今天全部完成', of: '完成 {n} / {m}', hello: '一個小習慣', helloMore: '每做一天，就點亮一顆星', hint: '說一個習慣，比如：讀十頁書', hintOne: '說一個新的，比如：讀十頁書。或者說：放下它', more: '新習慣', moreText: '還能加 {n} 個', moreOne: '還能加一個', idea: '這個怎麼樣？', keep: '是這個嗎？', silent: '沒聽清', twice: '已經有這個了',
    rest: '放下一個習慣', restText: '給新的留點地方', restAsk: '放下這個嗎？', gone: '先放下了', goneMore: '它的 {n} 顆星為你留著', goneNone: '隨時可以找回來', old: '它還有 {n} 顆星', oldNone: '以前有過的習慣',
    keysOpen: '輕點：完成   滑動：下一個', keysDone: '輕點：撤回   滑動：下一個', keysSky: '輕點：去做下一個   滑動：看每一個', keysSkyAll: '滑動：看每一個', keysHello: '輕點：說出來   滑動：看點子', keysIdea: '輕點：就它   滑動：換一個', keysAdd: '輕點：說出來   滑動：下一個', keysKeep: '輕點：留下   滑動：不要', keysRest: '輕點：選一個   滑動：下一個', keysPick: '輕點：放下   上滑：留著   下滑：下一個', keysPickOne: '輕點：放下   滑動：留著', keysGone: '輕點：找回來   滑動：繼續', keysOld: '輕點：找回來   滑動：下一個', keysClosing: '滑動：下一個', hearing: '正在聽', keysHear: '請說',
    ideas: ['喝一杯水', '讀十頁書', '散散步', '給喜歡的人打電話', '收拾五分鐘', '聽聽音樂'],
  },
};
// what a habit is about, from its words: the first line that fits gives the picture
const PICTURES = [
  ['drop', /water|drink|shower|喝|水(?!果)/i], ['book', /\b(read|book|page|study|learn|write|journal|diary)|读|讀|书|書|学|學|写|寫|日记|日記/i], ['weight', /gym|train|exercise|push|lift|stretch|yoga|sport|workout|健身|锻炼|鍛鍊|运动|運動|瑜伽|拉伸/i],
  ['shoe', /\b(walk|run|jog|step|hike|bike|cycl)|走|跑|散步|骑|騎/i], ['speech', /\b(call|phone|talk|text)\b|friend|someone|mum|mom|dad|family|电话|電話|朋友|家人|聊/i], ['music', /music|guitar|piano|sing|instrument|practi[cs]e|音乐|音樂|琴|唱/i],
  ['moon', /sleep|\bbed|night|睡/i], ['sun', /wake|morning|early|outside|breath|calm|meditat|早|起床|冥想/i], ['cup', /tea|coffee|breakfast|cook|茶|咖啡|饭|飯/i], ['leaf', /plant|garden|fruit|vegetable|salad|greens|花|菜|水果/i], ['home', /tidy|clean|dish|house|room|laundry|收拾|打扫|打掃|洗/i], ['heart', /thank|love|kind|grateful|谢|謝|爱|愛/i],
];
const SPARE = ['star', 'flag', 'bolt', 'flame', 'heart', 'cloud'], MOST = 6, WEEKS = 5;
const RING = [140, 124, 82], GRID = [322, 102, 38, 25.5];                     // the large ring; the stars: left, top, step across, step down
const round = (v) => Math.round(v * 10) / 10, fillIn = (text, n, m) => text.replace('{n}', n).replace('{m}', m);
/** A number from 0 to 1, always the same for the same place: the stars stay where they are. */
function chance(a, b) { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const dayOf = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);      // days as whole numbers
const weekday = (day) => (day + 3) % 7;                                     // 0 is Monday

/** The words of a screen, for glasses that take no pictures: lines of 44 letters, seven at most. */
const inLines = (words) => {
  const room = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0), out = [];
  for (const line of words.split('\n')) { out.push(''); for (const part of line.match(/[^\s\u2e80-\uffef]{1,40}\s*|./gu) ?? []) { if (room((out.at(-1) + part).trimEnd()) > 44) out.push(''); out[out.length - 1] += part; } }
  const kept = out.map((l) => l.trim()).filter(Boolean); if (kept.length > 7) kept.splice(6, kept.length, '...');
  return kept.join('\n');
};
let w, habits, away, today, view, page, idea, offer, note, gone, busy, steps, closing = false, came = 0;     // came: when a habit came up by itself, for a tap that was meant for the one before
// habits: [{ n: name, i: picture, d: [days done] }]; away: the same, let go
const did = (h, day = today) => h.d.includes(day);
function keep(g) { while (JSON.stringify(away).length > 30000) away.pop(); g.save('habits', habits); g.save('away', away); }      // room for years of twenty of them
const same = (a, b) => a.n.toLowerCase() === b.n.toLowerCase(), OLD = 6;
/** What can be taken without saying it, on the first screen: the ones let go, then the ideas. */
const ideas = () => [...away.slice(0, OLD), ...w.ideas.map((n) => ({ n }))];
const oldLine = (h) => (h.d.length > 1 ? fillIn(w.old, h.d.length) : w.oldNone);
const pages = () => ['sky', ...habits.map((_, i) => i), ...(habits.length < MOST ? ['add', ...away.slice(0, OLD).map((_, i) => `old ${i}`)] : []), ...(habits.length > 1 ? ['rest'] : [])];
const hint = () => (habits.length === 1 ? w.hintOne : w.hint);      // with a single one there is no page to let it go: it is said
const openOne = () => habits.findIndex((h) => !did(h));
const pictureOf = (name) => PICTURES.find(([, words]) => words.test(name))?.[0] ?? SPARE.find((s) => !habits.some((h) => h.i === s)) ?? 'star';
/** A kept list, as far as it can be read: what has no name is left out; a picture or a day that cannot be one is replaced or dropped. */
function read(list) {
  const pictures = [...PICTURES.map(([p]) => p), ...SPARE], day = (d) => Number.isInteger(d) && d >= 0 && d < 1e6;
  return (Array.isArray(list) ? list : []).filter((h) => typeof h?.n === 'string' && h.n.trim()).map((h) => ({ n: h.n, i: pictures.includes(h.i) ? h.i : pictureOf(h.n), d: Array.isArray(h.d) ? h.d.filter(day) : [] }));
}
/** Days in a row up to today, or up to yesterday while today is still open. */
function inARow(h) { let n = 0, day = did(h) ? today : today - 1; while (did(h, day)) { n += 1; day -= 1; } return n; }
function lineOf(h) {
  const row = inARow(h), n = h.d.filter((d) => d > today - WEEKS * 7).length;
  return row > 1 ? fillIn(w.row, row) : !n ? w.first : n === 1 ? w.star : fillIn(w.stars, n);
}

// ---- pieces of the pictures ----
function picture(name, x, y, size, light) {
  const k = size / 24, line = { line: light, width: Math.max(2, size / 14), smooth: false };
  if (name === 'book') return [{ group: [{ path: [0, -6, -4, -8, -10, -8, -10, 7, -4, 7, 0, 9, 4, 7, 10, 7, 10, -8, 4, -8, 0, -6, 0, 9], ...line }, { path: [-7, -3, -3.5, -2.5], ...line }, { path: [-7, 1.5, -3.5, 2], ...line }, { path: [3.5, -2.5, 7, -3], ...line }, { path: [3.5, 2, 7, 1.5], ...line }].map((s) => sized(s, k)), at: [x, y] }];
  if (name === 'weight') return [{ group: [{ path: [-5, 0, 5, 0], ...line }, { path: [-6, -7, -6, 7], ...line }, { path: [6, -7, 6, 7], ...line }, { path: [-9.5, -4, -9.5, 4], ...line }, { path: [9.5, -4, 9.5, 4], ...line }].map((s) => sized(s, k)), at: [x, y] }];
  if (name === 'shoe') return [{ group: [{ path: [-10, -6, -10, 6, 10, 6, 10, 3, 8, 0, 2, -2, -2, -7, -5, -4, -10, -6], ...line }, { path: [-10, 2.5, 10, 2.5], ...line }, { path: [-0.5, -1, 1.5, -3], ...line }].map((s) => sized(s, k)), at: [x, y] }];
  return [{ icon: name, at: [x, y], size, light }];
}
const sized = (s, k) => ({ ...s, path: s.path.map((v) => round(v * k)) });
const specks = (seed, many) => Array.from({ length: many }, (_, i) => ({ circle: [round(chance(seed, i) * 576), round(chance(seed, i + 200) * 222), round(0.6 + chance(seed, i + 400) * 0.7)], fill: 3 + Math.floor(chance(seed, i + 600) * 3) }));
const dust = (seed, many) => specks(seed, many).filter(({ circle: [x, y] }) => Math.hypot(x - RING[0], y - RING[1]) > 104 && x < 300);      // none behind the ring or the words
const star = (x, y, r, light = 15) => ({ area: Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, l = i % 2 ? r * 0.36 : r; return [round(x + l * Math.sin(a)), round(y - l * Math.cos(a))]; }).flat(), fill: light });
/** Today's ring. part: 0 is open, 1 is closed; rays: how far the light flies. */
function ring(name, part, rays = 0) {
  const [x, y, r] = RING, s = [{ circle: [x, y, r], line: part >= 1 ? 2 : 1, width: part >= 1 ? 20 : 12 }];
  if (part <= 0) s.push({ circle: [x, y, r], line: 8, width: 2.5, dash: [2, 10.88] });
  else s.push({ arc: [x, y, r, 0, round(360 * part)], line: 15, width: 10 });
  if (rays) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, from = r + 14 + (i % 2) * 3, to = from + rays * (i % 2 ? 0.6 : 1); s.push({ path: [x + from * Math.sin(a), y - from * Math.cos(a), x + to * Math.sin(a), y - to * Math.cos(a)].map(round), line: i % 2 ? 9 : 14, width: 3 }); }
  return [...s, ...picture(name, x, y, 76, part > 0 ? 15 : 10)];
}
/** The last five weeks: a star for each day it was done, joined to the next one like a figure in the sky. */
function sky(h, seed) {
  const first = today - weekday(today) - (WEEKS - 1) * 7, lines = [], stars = [], place = (day) => { const c = weekday(day), r = Math.floor((day - first) / 7); return [round(GRID[0] + c * GRID[2] + (chance(seed, day) - 0.5) * 16), round(GRID[1] + r * GRID[3] + (chance(seed + 50, day) - 0.5) * 14)]; };
  let before = null;
  for (let day = first; day <= today; day++) {
    const [x, y] = place(day), on = did(h, day);
    if (weekday(day) === 0) before = null;
    if (on) {
      if (before) lines.push({ path: [...before, x, y], line: 6, width: 1.5 });
      before = [x, y]; stars.push(day === today ? { circle: [x, y, 14], fill: 2 } : { circle: [x, y, 7], fill: 1 }, day === today ? star(x, y, 13) : chance(seed, day + 9) > 0.7 ? star(x, y, 8) : { circle: [x, y, 3.4 + chance(seed, day + 7)], fill: 11 + Math.floor(chance(seed, day + 3) * 4) });
    } else stars.push(day === today ? { circle: [x, y, 8], line: 12, width: 2, dash: [3, 4] } : { circle: [x, y, 1.6], fill: 5 });
  }
  return [...lines, ...stars, ...w.days.map((d, i) => ({ text: d, at: [GRID[0] + i * GRID[2], 242], size: 18, align: 'center', bold: i === weekday(today), light: i === weekday(today) ? 15 : 7 }))];
}
/** Which page this is, as small dots under the ring. */
const dots = () => { const all = pages(), left = RING[0] - (all.length - 1) * 8; return all.map((p, i) => ({ circle: [left + i * 16, 246, p === page ? 4.5 : 2.5], fill: p === page ? 15 : 6 })); };
const wide = (text) => [...text].reduce((n, c) => n + (c > '\u2e80' ? 2 : 1), 0);      // about how much room it takes
const title = (big, small) => (wide(big) > 22                               // a long name gets two lines
  ? [{ text: big, at: [304, 30], size: 22, bold: true, room: 262, lines: 2 }, { text: small, at: [304, 74], size: 18, light: 10, room: 256 }]
  : [{ text: big, at: [304, 30], size: wide(big) > 17 ? 23 : 28, bold: true, room: 262 }, { text: small, at: [304, 64], size: 20, light: 10, room: 256 }]);
const side = (big, small) => [{ text: big, at: [304, 98], size: 32, bold: true, room: 256, lines: 2 }, { text: small, at: [304, 174], size: 22, light: 10, room: 250, lines: 3 }];

// ---- the screens ----
function habit(g, i, part, rays) {
  const h = habits[i], on = did(h), line = rays !== undefined && openOne() < 0 ? w.skyAll : lineOf(h), shapes = [...dust(i + 3, 40), ...ring(h.i, part ?? (on ? 1 : 0), rays ?? (on ? 8 : 0)), ...title(h.n, line), ...sky(h, i * 9 + 1), ...dots()];
  g.draw({ shapes, bottom: closing ? w.keysClosing : on ? w.keysDone : w.keysOpen, words: inLines(`${h.n}. ${on ? w.done : w.open}. ${line}`) });
}
/** Every habit in one picture: today's rings, each under an arc of small stars for the seven days before. */
function overview(g) {
  const n = habits.filter((h) => did(h)).length, many = habits.length, all = n === many, s = specks(12, 40);
  const rows = many > 4 ? 2 : 1, across = rows > 1 ? 3 : many, step = Math.min(200, 576 / across), r = [0, 58, 54, 50, 42, 27, 27][many];
  s.push({ text: all ? w.skyAll : w.sky, at: [all ? 56 : 20, 26], size: 30, bold: true, room: 330 }, { text: fillIn(w.of, n, many), at: [556, 27], size: 20, light: 10, align: 'right' });
  if (all) s.push({ circle: [32, 26, 17], fill: 1 }, star(32, 26, 16));
  habits.forEach((h, i) => {
    const row = Math.floor(i / across), here = Math.min(across, many - row * across), x = round(288 + (i % across - (here - 1) / 2) * step), y = rows > 1 ? 90 + row * 101 : 132, on = did(h);
    if (on && i % across && did(habits[i - 1])) s.push({ path: [x - step + r + 16, y, x - r - 16, y], line: 7, width: 2 });         // rings that are done hold together
    s.push(on ? { circle: [x, y, r], line: 15, width: r / 7 } : { circle: [x, y, r], line: 8, width: 2.5, dash: [2, 8] }, ...picture(h.i, x, y, round(r * 0.95), on ? 15 : 10));
    for (let k = 7; k > 0; k--) { const a = ((4 - k) * 24 * Math.PI) / 180, l = r + (rows > 1 ? 11 : 16), p = [round(x + l * Math.sin(a)), round(y - l * Math.cos(a))]; s.push({ circle: [...p, did(h, today - k) ? (rows > 1 ? 3 : 4) : 1.5], fill: did(h, today - k) ? 12 : 6 }); }
    s.push({ text: h.n, at: [x, rows > 1 ? y + 43 : y + r + 36], size: rows > 1 ? 18 : 20, light: on ? 15 : 10, align: 'center', room: step - 14, lines: rows > 1 ? 1 : 2 });
  });
  g.draw({ shapes: s, bottom: all ? w.keysSkyAll : w.keysSky, words: inLines(`${all ? w.skyAll : w.sky}. ${fillIn(w.of, n, many)}`) });
}
/** A figure in the sky for the first start: a small plant whose leaves are stars. */
function invitation() {
  const p = [[140, 214], [138, 168], [146, 122], [138, 72], [92, 142], [64, 104], [186, 98], [222, 62], [104, 60], [172, 36]], join = [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [2, 6], [6, 7], [3, 8], [3, 9]];
  return [...Array.from({ length: 60 }, (_, i) => ({ circle: [round(chance(9, i) * 285), round(chance(8, i) * 240), 1], fill: 4 })), { path: [40, 226, 100, 216, 180, 216, 244, 226], smooth: true, line: 6 }, ...join.map(([a, b]) => ({ path: [...p[a], ...p[b]], line: 7, width: 2 })), ...p.slice(1).flatMap(([x, y], i) => [{ circle: [x, y, 15], fill: 1 }, star(x, y, i % 3 ? 12 : 15)])];
}
function plus() { const [x, y, r] = RING; return [{ circle: [x, y, r], line: 8, width: 2.5, dash: [2, 10.88] }, { circle: [x, y, r - 20], line: 3, width: 2 }, { icon: 'plus', at: [x, y], size: 76, width: 5 }]; }
const SCREENS = {
  hello(g) { g.draw({ shapes: [...invitation(), ...side(note || w.hello, w.helloMore)], bottom: w.keysHello, words: inLines(`${note || w.hello}. ${w.helloMore}`) }); },
  idea(g) { const h = ideas()[idea]; if (h.d) return SCREENS.old(g, h); g.draw({ shapes: [...dust(4, 40), ...ring(pictureOf(h.n), 0), ...side(h.n, w.idea)], bottom: w.keysIdea, words: inLines(`${w.idea} ${h.n}`) }); return undefined; },
  /** One that was let go: its sky is still there. */
  old(g, h) { const line = oldLine(h); g.draw({ shapes: [...dust(8, 40), ...ring(h.i, 0), ...title(h.n, line), ...sky(h, 77), ...(view === 'pages' ? dots() : [])], bottom: w.keysOld, words: inLines(`${h.n}. ${line}`) }); },
  hearing(g) { const [x, y] = RING; g.draw({ shapes: [30, 56, 82].map((r, i) => ({ circle: [x, y, r + 14], line: 9 - i * 3, width: 3 })).concat(picture('speech', x, y, 48, 15), side(w.hearing, hint())), bottom: w.keysHear, words: inLines(hint()) }); },
  offer(g) { g.draw({ shapes: [...dust(5, 40), ...ring(offer.i, 0), ...side(offer.n, w.keep)], bottom: w.keysKeep, words: inLines(`${offer.n}. ${w.keep}`) }); },
  pick(g) { const h = habits[page]; g.draw({ shapes: [...ring(h.i, 0), ...side(h.n, w.restAsk)], bottom: habits.length > 1 ? w.keysPick : w.keysPickOne, words: inLines(`${h.n}. ${w.restAsk}`) }); },
  gone(g) {
    const n = gone.h.d.length, more = n > 1 ? fillIn(w.goneMore, n) : w.goneNone, s = picture(gone.h.i, RING[0], RING[1], 76, 7);      // its stars drift away
    for (let i = 0; i < Math.min(40, Math.max(8, n)); i++) { const a = chance(3, i) * 7, r = 62 + chance(4, i) * 60; s.push(i % 4 ? { circle: [round(RING[0] + r * Math.sin(a)), round(RING[1] + r * Math.cos(a)), 2.4], fill: 9 } : star(RING[0] + r * Math.sin(a), RING[1] + r * Math.cos(a), 8, 13)); }
    g.draw({ shapes: [...s, ...side(w.gone, more)], bottom: w.keysGone, words: inLines(`${gone.h.n}. ${w.gone}. ${more}`) });
  },
  pages(g) {
    if (!pages().includes(page)) page = 'sky';
    if (page === 'sky') return overview(g);
    if (typeof page === 'number') return habit(g, page);
    if (page.startsWith('old')) return SCREENS.old(g, away[Number(page.slice(4))]);
    const left = MOST - habits.length, add = page === 'add', big = add ? note || w.more : w.rest, small = add ? (left === 1 ? w.moreOne : fillIn(w.moreText, left)) : w.restText;
    const [x, y, r] = RING, art = add ? plus() : [{ circle: [x, y, r], line: 4, width: 2 }, { area: [x - 44, y + 30, x - 30, y - 28, x + 48, y - 42, x + 34, y + 26, x - 16, y + 38], smooth: true, line: 13, width: 3 }, { path: [x - 60, y + 54, x - 20, y + 10, x + 26, y - 20], smooth: true, width: 3 }, star(x + 66, y - 52, 9, 12), star(x - 64, y - 30, 7, 10)];
    g.draw({ shapes: [...dust(7, 40), ...art, ...side(big, small), ...dots()], bottom: add ? w.keysAdd : w.keysRest, words: inLines(`${big}. ${small}`) });
  },
};
function draw(g) { clearTimeout(steps); closing = false; SCREENS[view](g); }
/** The ring closes in a few steps and throws light, stands for a second, and the next open habit comes. A tap meanwhile only shows the full ring. */
function celebrate(g, i, from = 0) {
  const pictures = [[0.4, 0], [0.8, 0], [1, 10], [1, 16], [1, 8]], next = (k) => { habit(g, i, ...pictures[k]); steps = setTimeout(() => (k < pictures.length - 1 ? next(k + 1) : goOn(g)), k < pictures.length - 1 ? 250 : 1000); };
  clearTimeout(steps); closing = true; next(from);
}
function goOn(g) {
  if (!newDay(g)) { const n = habits.length, at = habits.map((_, k) => (page + 1 + k) % n).find((k) => !did(habits[k])); page = at ?? 'sky'; came = g.now().getTime(); }
  draw(g);
}
/** Midnight, also while the app was open: a new day has new rings. */
function newDay(g) { const day = dayOf(g.now()); if (day === today) return false; today = day; return true; }

/** Which habit is to be let go: "let it go", "let go of reading", 放下读书. undefined: that was not what was said. */
function letGo(said) {
  const bare = (s) => s.toLowerCase().replace(/^(?:the|my) (?!habit$)/, '').replace(/([^aeiou\W])\1ing\b|ing\b/g, '$1'), m = /^let (.+) go$|^let go(?: of (.+))?$|^(?:remove|delete) (.+)$|^(?:放下|删掉|刪掉)(.*)$/i.exec(said), name = bare(m?.slice(1).find(Boolean) ?? '');
  return !m ? undefined : /^(?:it|this|that|this one|(?:the|this|a|my) habit|它|[这這][个個](?:习惯|習慣)?|)$/.test(name) ? habits[0] : habits.find((h) => bare(h.n).includes(name) || name.includes(bare(h.n)));
}
async function hear(g) {
  const from = view; view = 'hearing'; busy = true; note = ''; draw(g);
  let said = '';
  try { said = await g.listen(hint()); } catch { /* the same as nothing heard */ }
  busy = false; newDay(g);
  const heard = said.replace(/\s+/g, ' ').replace(/^\s*(?:(?:and|so|um+|uh+|please|every day|each day|每天)[\s,，]+|(?:i want to|i would like to|i'd like to|i will|i'll|my (?:new )?habit is(?: to)?|to)\s+|我(?:每天)?(?:想要?|要)(?!求)|每天(?:要|都要)?(?=[\u4e00-\u9fff]{2}))*/i, '').replace(/^[\s"']+|[\s.。!！?？"',，]+$/g, '');
  const name = heard.length > 40 ? heard.slice(0, 41).replace(/\s\S*$/, '') : heard;       // a very long one ends after a whole word
  const goes = letGo(heard); if (goes) { view = 'pick'; page = habits.indexOf(goes); return draw(g); }      // it asks first
  if (!name) { note = w.silent; view = from; return draw(g); }
  if (habits.some((h) => h.n.toLowerCase() === name.toLowerCase())) { note = w.twice; view = from; return draw(g); }
  const n = name[0].toUpperCase() + name.slice(1); offer = { n, i: pictureOf(n) }; view = 'offer'; draw(g);
}
/** A new one, or one that was let go: then with all its stars. */
function add(g, n, i) {
  const old = away.find((h) => same(h, { n })); away = away.filter((h) => h !== old); habits.push(old ?? { n, i, d: [] }); keep(g); view = 'pages'; page = habits.length - 1;
}
function toggle(g) {
  const h = habits[page], on = did(h);
  h.d = on ? h.d.filter((d) => d !== today) : [...h.d, today].slice(-400); keep(g);
  if (on) draw(g); else celebrate(g, page);
}
function swipe(g, by) {
  if (busy) return;
  newDay(g); note = '';
  if (view === 'hello') { view = 'idea'; idea = by > 0 ? 0 : ideas().length - 1; }
  else if (view === 'idea') { idea += by; if (idea < 0 || idea >= ideas().length) view = 'hello'; }
  else if (view === 'offer') { offer = null; view = habits.length ? 'pages' : 'hello'; }
  else if (view === 'pick') { if (by < 0 || habits.length < 2) { view = 'pages'; page = habits.length < 2 ? 0 : 'rest'; } else page = (page + 1) % habits.length; }
  else if (view === 'gone') { gone = null; page = 'sky'; view = habits.length ? 'pages' : 'hello'; }
  else { const all = pages(); page = all[(all.indexOf(page) + by + all.length) % all.length]; }
  draw(g);
}

// ---- a sentence while the app is not open: which habit is it? "I did my reading" is "Read ten pages", "I read a letter" is not
const FORMS = { drank: 'drink', drunk: 'drink', ran: 'run', went: 'go', gone: 'go', wrote: 'write', written: 'write', swam: 'swim', slept: 'sleep', ate: 'eat', eaten: 'eat', took: 'take', taken: 'take', did: 'do', done: 'do', made: 'make', sang: 'sing', rode: 'ride', woke: 'wake', got: 'get', kept: 'keep', practise: 'practice', practised: 'practice', practising: 'practice', bed: 'bed', morning: 'morning', evening: 'evening' };
const NUMBERS = 'one two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty ninety hundred'.split(' '), VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 30, 40, 50, 60, 90, 100];
const stem = (x) => (FORMS[x] ?? x).replace(/(?<=[a-z]{3})ied$|(?<=[a-z]{2})ies$/, 'y').replace(/(?<=[a-z]*[aeiouy][a-z]*[a-z])(?:ing|ed)$/, '').replace(/(?<=[aeiou])([bdgmnprt])\1$/, '$1').replace(/(?<=[a-z]{2}[^s])s$/, '').replace(/(?<=[a-z]{3})(?:e|ion)$/, '');
const words = (s) => s.split(' ').map(stem), EMPTY = new Set(words("i i've have we we've do finish complete go just already my our the a an of for with to on at in some today tonight this now again yet it up")), SOFT = new Set(words('minute min hour km kilometer kilometre mile page glass cup time lap step morning evening afternoon night daily every each day'));
const AMOUNT = /([零一二两兩三四五六七八九十百半\d]+)(?:个|個)?(?:页|頁|杯|分钟|分鐘|小时|小時|公里|千米|步|次|遍|篇|首|组|組|个|個|章|段|句)/g;
/** The traditional characters of everyday habits as simplified ones: a habit kept in one way of writing is found in the other. */
const SIMPLE = Object.fromEntries('讀读書书頁页寫写學学運运動动鍛锻鍊炼練练習习聽听樂乐單单詞词記记電电話话給给歡欢鐘钟氣气體体掃扫藥药飯饭騎骑車车間间過过彈弹語语詩诗報报紙纸畫画澆浇護护膚肤麵面湯汤蘋苹開开關关時时'.match(/../g).map((p) => [p[0], p[1]]));
/** What a habit or a sentence is about: { is: its words, soft: how much and when, many: the numbers in it }. */
function gist(text) {
  if (/[\u4e00-\u9fff]/.test(text)) {
    const s = text.replace(/[\u4e00-\u9fff]/g, (c) => SIMPLE[c] ?? c).replace(/做完|完成|今天的?|每天|每日|刚才|剛才|刚刚|剛剛|[刚剛我]|已经|已經|早上|晚上|上午|下午/g, '').replace(/(?:[吗嗎]|[没沒]有?)$/, '').replace(/[了过過完的\s]/g, '');
    return { is: [s.replace(AMOUNT, '').replace(/(.)\1/g, '$1').replace(/^[做去]/, '')].filter(Boolean), soft: [], many: [...s.matchAll(AMOUNT)].map((m) => m[1]).join() };
  }
  const all = text.toLowerCase().replace(/’/g, "'").replace(/\bwork-?outs?\b/g, 'work out').replace(/[^a-z0-9' ]+/g, ' ').split(' ').filter(Boolean), number = (x) => (/^\d+$/.test(x) ? Number(x) : VALUES[NUMBERS.indexOf(x)]);
  const rest = all.filter((x) => number(x) === undefined).map(stem).filter((x) => !EMPTY.has(x));
  return { is: rest.filter((x) => !SOFT.has(x)), soft: rest.filter((x) => SOFT.has(x)), many: all.map(number).filter((x) => x !== undefined).join() };
}
/** The one habit that is meant, or -1: none, or more than one it could be. claims: "I did my ...", so a part of its name is enough. */
function meant(text, claims) {
  const s = gist(text), hold = (a, b) => a.every((x) => b.includes(x)), chinese = /[\u4e00-\u9fff]/.test(text);
  const is = habits.map((h) => gist(h.n)), agree = (h) => !h.many || !s.many || h.many === s.many;
  const whole = (h) => h.is.length > 0 && hold(s.is, h.is) && hold(h.is, s.is), part = (h) => claims && s.is.length > 0 && (chinese ? s.is[0].length > 1 && (h.is[0] ?? '').includes(s.is[0]) : hold(s.is, h.is));
  // "ten pages" of "Read ten pages": how much is all that was said
  const amount = (h) => claims && !s.is.length && /\bmy\b/i.test(text) && !chinese && s.soft.length > 0 && Boolean(s.many) && s.many === h.many && hold(s.soft, h.soft);
  for (const fits of [whole, part, amount]) { const those = is.flatMap((h, i) => (fits(h) && agree(h) ? [i] : [])); if (those.length) return those.length === 1 ? those[0] : -1; }
  return -1;
}
/** Was it today? A ring is only ever closed for today. Gives the sentence without "an hour ago", or '' for another day. */
function ofToday(text, now) {
  if (/\b(?:yesterday|last (?:night|week)|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b|昨|前天|明天|上周|上週|[周週][一二三四五六日天]|星期/i.test(text)) return '';
  const ago = /\s+(\d+|an?|half an|[a-z]+) (minute|hour)s? ago$/i.exec(text), many = ago && (Number(ago[1]) || VALUES[NUMBERS.indexOf(ago[1].toLowerCase())] || 1);
  if (!ago) return /\bago\b|前$/.test(text) ? '' : text;
  return dayOf(new Date(now.getTime() - many * (ago[2].toLowerCase() === 'hour' ? 3600000 : 60000))) === today ? text.slice(0, ago.index) : '';
}
/** One habit for somebody who has not opened the app: its ring, and in words whether today is done. */
function atAGlance(g, i) {
  const h = habits[i], on = did(h), line = lineOf(h), big = title(h.n, on ? w.done : w.open);
  g.draw({ shapes: [...dust(i + 3, 40), ...ring(h.i, on ? 1 : 0, on ? 8 : 0), big[0], { ...big[1], bold: on, light: on ? 15 : 10 }, ...sky(h, i * 9 + 1), { text: line, at: [RING[0], 242], size: 18, light: 9, align: 'center', room: 270 }], words: inLines(`${h.n}. ${on ? w.done : w.open}. ${line}`) });
}

app({
  /** "I did my reading", "did I meditate today", with the app not open. Only a habit that is there; done already: it stays done. */
  said(g, sentence, found) {
    w = WORDS[g.lang] ?? WORDS.en; habits = g.load('habits') ?? []; away = g.load('away') ?? []; today = dayOf(g.now());
    if (!habits.length) return false;
    if (found.ask && /\bhabits\b|习惯|習慣/i.test(found.say)) { overview(g); return true; }
    const text = ofToday(sentence, g.now()), i = text ? meant(text, /\b(?:do|did|done|finish|finished|completed)\b|做完|完成/i.test(found.say)) : -1;
    if (i < 0 || (!found.ask && /[\u4e00-\u9fff]/.test(text) && !/[了过過完]/.test(text))) return false;
    if (!found.ask && !did(habits[i])) { habits[i].d = [...habits[i].d, today].slice(-400); keep(g); }
    atAGlance(g, i);
    return true;
  },
  start(g) {
    w = WORDS[g.lang] ?? WORDS.en; habits = []; habits = read(g.load('habits')); away = [...habits.splice(MOST), ...read(g.load('away'))];       // more than there is room for wait with the ones let go
    closing = false; today = dayOf(g.now()); note = ''; busy = false; idea = 0;
    view = habits.length ? 'pages' : 'hello'; page = openOne() < 0 ? 'sky' : openOne();       // the first one that is still open
    draw(g);
  },
  tap(g) {
    if (busy) return undefined;
    if (newDay(g) && view === 'pages') return draw(g);                      // the screen still showed yesterday
    if (g.now().getTime() - came < 500) return undefined;                   // it came just now: the tap was for the one before
    if (view === 'hello' || (view === 'pages' && page === 'add')) return hear(g);
    if (view === 'idea') { const { n, i } = ideas()[idea]; add(g, n, i ?? pictureOf(n)); }
    else if (view === 'offer') add(g, offer.n, offer.i);
    else if (view === 'pick') { gone = { h: habits[page], at: page }; habits.splice(page, 1); away = [gone.h, ...away.filter((h) => !same(h, gone.h))]; keep(g); view = 'gone'; }
    else if (view === 'gone') { away = away.filter((h) => h !== gone.h); habits.splice(gone.at, 0, gone.h); keep(g); page = gone.at; gone = null; view = 'pages'; }
    else if (`${page}`.startsWith('old')) { const { n, i } = away[Number(page.slice(4))]; add(g, n, i); }
    else if (page === 'rest') { view = 'pick'; page = 0; }
    else if (page === 'sky') page = openOne() < 0 ? 0 : openOne();
    else if (closing) return celebrate(g, page, 4);                         // a tap to hurry it shows the full ring, and takes nothing back
    else return toggle(g);
    return draw(g);
  },
  up(g) { swipe(g, -1); },
  down(g) { swipe(g, 1); },
  tick(g) { if (newDay(g) && !busy) draw(g); },
});
