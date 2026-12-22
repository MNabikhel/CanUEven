// Friend Sky: your people as stars. A star is bright when you were in touch and fades with the weeks;
// one of the faint ones twinkles: "Say hello to Ben?". Friends of one circle are a constellation.
// Kept on this computer: names, circles, the last day in touch and one line for next time.
const WORDS = {
  en: {
    example: 'An example', first: 'Your people, as stars', firstSay: 'Say a name to begin. The names you say are kept on this computer only.', firstKeys: 'Tap: say a name   Swipe: how it works', fade: 'Quiet friends grow faint', fadeSay: 'Be in touch, and they light up again.',
    hint: 'A name, or "Anna from work"', hintMore: 'A name, or "I met Anna"', noteHint: 'What to remember about {n}', more: 'Or: "forget Anna", "ask Anna about her trip"', speak: 'Just say it', wait: 'Listening...', noteWait: 'Listening for {n}...',
    hello: 'Say hello to {n}?', quiet: 'Last in touch: {a}', shine: 'All your stars are bright', shineSay: 'Nobody has been quiet for long.', count: 'Say "Ben from work" to join a circle.',
    skyKeys: 'Tap: add a star   Swipe: see each one', undoKeys: 'Tap: add a star   Up: undo   Down: see each',
    noName: 'I did not catch a name', noNameSay: 'Try "Anna", or "Anna from work".', full: 'Your sky is full', fullSay: 'Say "forget" and a name to make room.', trouble: 'That did not work',
    gone: '{n} has left your sky', goneSay: 'Swipe up to bring the star back.', unknown: 'No star called {n}',
    isNew: 'A new star', today: 'In touch today', ago: '{a}', notYet: 'No hello yet', next: 'For next time', nothing: 'Nothing to remember yet', isNewSay: 'Talked today? Then tap.', missed: 'I did not hear anything. Tap to try again.', small: 'A short hello is enough', sayNote: 'Tap and say what to ask next time',
    starKeys: 'Tap: in touch today   Swipe: next star', litKeys: 'Tap: for next time   Up: undo   Down: next', todayKeys: 'Tap: for next time   Swipe: next star', newKeys: 'Tap: in touch today   Up: undo   Down: next', noteKeys: 'Tap: say it again   Up: undo   Down: next',
    days: '{x} days ago', yesterday: 'Yesterday', weeks: '{x} weeks ago', months: '{x} months ago', year: 'Over a year ago', sample: ['Anna', 'Ben', 'Maya', 'Leo', 'Grandma', 'Tom'],
  },
  zh: {
    example: '例子', first: '朋友，就是星星', firstSay: '说一个名字就开始。名字只留在这台电脑上。', firstKeys: '点一下：说一个名字   滑动：怎么看', fade: '久不联系，星星会变暗', fadeSay: '联系一次，它又亮起来。',
    hint: '一个名字，或“同事的小明”', hintMore: '一个名字，或“今天见了小明”', noteHint: '下次想问{n}什么', more: '也可以说：“忘掉小明”，“问小明旅行的事”', speak: '直接说就好', wait: '正在听……', noteWait: '正在听，关于{n}……',
    hello: '跟{n}打个招呼？', quiet: '上次联系：{a}', shine: '每颗星都很亮', shineSay: '最近大家都有联系。', count: '说“同事的小明”，就能连成星座。',
    skyKeys: '点一下：添一颗星   滑动：逐个看', undoKeys: '点一下：添一颗星   上滑：撤销   下滑：逐个看',
    noName: '没有听清名字', noNameSay: '试试“小明”，或“同事的小明”。', full: '星空满了', fullSay: '已有24颗星。说“忘掉”加名字，可以空出位置。', trouble: '刚才没有成功',
    gone: '{n}离开了你的星空', goneSay: '上滑可以找回这颗星。', unknown: '没有叫{n}的星星',
    isNew: '一颗新星', today: '今天联系过', ago: '{a}', notYet: '还没打过招呼', next: '下次记得', nothing: '还没有要记的事', isNewSay: '今天联系过？点一下。', missed: '没有听到声音。点一下再试。', small: '简单问候一声就好', sayNote: '点一下，说说下次想问什么',
    starKeys: '点一下：今天联系过   滑动：下一颗', litKeys: '点一下：下次记得   上滑：撤销   下滑：下一颗', todayKeys: '点一下：下次记得   滑动：下一颗', newKeys: '点一下：今天联系   上滑：撤销   下滑：下一颗', noteKeys: '点一下：重说   上滑：撤销   下滑：下一颗',
    days: '{x}天前', yesterday: '昨天', weeks: '{x}周前', months: '{x}个月前', year: '一年多以前', sample: ['小安', '小本', '美雅', '小乐', '奶奶', '阿通'],
  },
};
// Our own words in Traditional characters; names stay as they were heard.
const TRAD = Object.fromEntries([...'说个开这台电脑点动么联系会变来问听关于颗连销没试满刚离过还记简单声乐见'].map((c, i) => [c, '說個開這臺電腦點動麼聯繫會變來問聽關於顆連銷沒試滿剛離過還記簡單聲樂見'[i]]));
const MOST = 24, QUIET = 14, DAY = 86400000;
let w, zh, people = [], view = 'sky', order = [], at = 0, fresh = '', undo = null, banner = null, phase = 0, busy = false, timer = null, grow = 1, drawnDay = 0;

const say = (s, o = {}) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const short = (s, most) => { let out = '', n = 0; for (const c of s) { n += c > '\u2e7f' ? 2 : 1; if (n > most) return `${out.trim()}…`; out += c; } return out; };
const wide = (s, size) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 1 : 0.58), 0) * size;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// ---- days
const dayOf = (ms) => { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const daysOf = (g, p) => Math.max(0, dayOf(+g.now()) - dayOf(p.last ?? p.since));
function ago(n) {
  if (n < 1) return w.today; if (n < 2) return w.yesterday; if (n < 14) return say(w.days, { x: n }); if (n < 60) return say(w.weeks, { x: Math.floor(n / 7) });
  return n < 365 ? say(w.months, { x: Math.floor(n / 30) }) : w.year;
}
/** The same time, some days ago: by the calendar, so that a change of the clocks moves no day. */
const daysAgo = (g, n) => { const d = g.now(); d.setDate(d.getDate() - n); return +d; };
/** How bright, 4 to 15. A star without a day yet is in the middle. */
const lightOf = (g, p) => { if (!p.last) return 9; const n = daysOf(g, p); return n < 1 ? 15 : n < 4 ? 13 : n < 8 ? 11 : n < 15 ? 9 : n < 31 ? 7 : n < 61 ? 5 : 4; };
const byQuiet = (g) => [...people].sort((a, b) => daysOf(g, b) - daysOf(g, a));
/** Whom to say hello to: one of the three quietest, another one each day. */
function quietest(g) { const list = byQuiet(g).filter((p) => daysOf(g, p) >= QUIET).slice(0, 3); return list[dayOf(+g.now()) % (list.length || 1)] ?? null; }
/** The order of the swipes: whom to say hello to, then the others, the quietest first. */
const around = (g, first = quietest(g)) => [...(first ? [first] : []), ...byQuiet(g).filter((p) => p !== first)];

// ---- where the stars stand
/** A place for a new star: near its circle, away from everyone else. It keeps that place. */
function place(p, others) {
  let seed = [...p.name].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 2147483647, 7), best = null, most = -Infinity;
  const random = () => (seed = (seed * 48271 + 11) % 2147483647) / 2147483647;
  const mine = others.filter((o) => p.circle && same(o.circle, p.circle));
  for (let i = 0; i < 220; i++) {
    const x = Math.round(48 + random() * 480), y = Math.round(28 + random() * 128);
    const far = others.length ? Math.min(...others.map((o) => Math.hypot((o.x - x) * 0.8, (o.y - y) * 1.35))) : 200 - Math.hypot(x - 200, y - 90);
    const near = mine.length ? Math.min(...mine.map((o) => Math.hypot(o.x - x, o.y - y))) : 0;
    const good = Math.min(far, 105) - Math.max(0, near - 105) * 2;
    if (good > most) { most = good; best = [x, y]; }
  }
  [p.x, p.y] = best;
}
/** The lines of the constellations: each star to the nearest one of its circle that is joined already. */
function lines(list) {
  const out = [], left = list.filter((p) => p.circle);
  while (left.length) {
    const joined = [left.shift()];
    for (;;) {
      let best = null;
      for (const a of joined) for (const b of left) if (same(a.circle, b.circle)) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (!best || d < best.d) best = { a, b, d }; }
      if (!best) break;
      out.push([best.a, best.b]); joined.push(best.b); left.splice(left.indexOf(best.b), 1);
    }
  }
  return out;
}
/** A line between two stars that stops short of both. */
function between(a, b, gap) {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = Math.min(0.4, gap / d);
  return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, b.x - (b.x - a.x) * k, b.y - (b.y - a.y) * k];
}
/** Where each name goes: below its star, or wherever it covers nothing. In a crowd some go without. */
function labels(list, joins, must, light) {
  const boxes = [], dots = joins.flatMap(([a, b]) => Array.from({ length: 13 }, (_, i) => [a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12]));
  for (const p of [...list].sort((a, b) => (b === must) - (a === must))) {
    const name = short(p.name, 12), half = wide(name, 18) / 2 + 3, more = light(p) > 10 || p === must ? 7 : 0;
    let best = null;
    [[0, 24 + more], [half + 15 + more, 0], [-half - 15 - more, 0], [0, -22 - more]].forEach(([dx, dy], i) => {
      const x = p.x + dx, y = p.y + dy, inside = (a, b, r = 0) => Math.abs(a - x) < half + r && Math.abs(b - y) < 11 + r;
      let cost = i;
      if (x - half < 6 || x + half > 570 || y < 14 || y > 181) cost += 100;
      cost += 40 * boxes.filter((o) => Math.abs(o.x - x) < o.half + half && Math.abs(o.y - y) < 21).length + 40 * list.filter((o) => o !== p && inside(o.x, o.y, 5)).length + 5 * dots.filter((d) => inside(...d)).length;
      if (!best || cost < best.cost) best = { p, name, x, y, half, cost };
    });
    if (best.cost < 40 || p === must) boxes.push(best);
  }
  return boxes;
}

// ---- drawing
/** Far stars, thicker along a band across the sky. */
const DUST = (() => { let r = 11; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; return Array.from({ length: 125 }, (_, i) => {
  const x = Math.round(R() * 576), y = Math.round(i < 45 ? R() * 226 : 178 - x * 0.27 + (R() + R() + R() - 1.5) * 62);
  return { circle: [x, y, Math.round(R() * (i < 45 ? 9 : 6)) / 10 + 0.4], fill: 3 + Math.floor(R() * 3) };
}); })();
/** A sparkle with four long points. */
const sparkle = (x, y, r, light, turn = 0) => ({ group: [{ area: [0, -r, r * 0.13, -r * 0.13, r, 0, r * 0.13, r * 0.13, 0, r, -r * 0.13, r * 0.13, -r, 0, -r * 0.13, -r * 0.13], fill: light }], at: [x, y], turn });
function star(p, light) {
  const r = 2 + light * 0.24;
  return [...(light > 10 ? [{ circle: [p.x, p.y, r * 3], fill: 1 }, { circle: [p.x, p.y, r * 1.9], fill: 3 }, sparkle(p.x, p.y, light * 0.8, light - 7, 45), sparkle(p.x, p.y, light * 1.6, light - 1)] : []), { circle: [p.x, p.y, r], fill: Math.max(5, light) }];
}
/** Two people on a hill, looking up. */
const HILL = [
  { area: [330, 258, 400, 249, 470, 236, 530, 233, 580, 240, 580, 258], fill: 1 }, { path: [330, 257, 400, 249, 470, 236, 530, 233, 580, 240], smooth: true, line: 7, width: 2 },
  ...[[488, 0], [512, 1]].flatMap(([x, i]) => [{ circle: [x + 1, 206 + i * 3, 5.5], fill: 10 }, { area: [x - 5, 214 + i * 3, x + 4, 213 + i * 3, x + 8, 225, x + 20, 227, x + 21, 234, x - 7, 235], smooth: true, fill: 10 }]),
];
/** While listening: a voice going up from the hill. */
const VOICE = [14, 25, 36].map((r, i) => ({ arc: [513, 210, r, 38, 96], line: 13 - i * 3, width: 2.5 }));
/** When everybody is bright: a shooting star. */
const METEOR = [{ area: [462, 180, 408, 209, 405, 204], fill: 6 }, sparkle(406, 207, 11, 14)];
function sky(g, list, { big, sub, bottom, must = null, corner = '', extra = [] }) {
  const light = (p) => p.light ?? lightOf(g, p), joins = lines(list), shapes = [...DUST, ...HILL, ...extra];
  for (const [a, b] of joins) shapes.push({ path: between(a, b, 15), line: 6, width: 1.5 });
  for (const p of list) {
    if (p !== must) { shapes.push(...star(p, light(p))); continue; }
    shapes.push(...(phase ? [{ circle: [p.x, p.y, 17], fill: 1, line: 9, width: 1.5 }, sparkle(p.x, p.y, 16, 14), { circle: [p.x, p.y, 3.5], fill: 15 }] : [{ circle: [p.x, p.y, 17], line: 6, width: 1.5, dash: [3, 6] }, sparkle(p.x, p.y, 9, 8), { circle: [p.x, p.y, 3], fill: 10 }]));
  }
  if (!list.length) shapes.push({ circle: [288, 96, 34], line: 5, width: 1.5, dash: [3, 7] }, { circle: [288, 96, 15], fill: 2 }, sparkle(288, 96, 24, 12), { circle: [288, 96, 4], fill: 15 });   // where the first star will be
  for (const l of labels(list, joins, must, light)) shapes.push({ text: l.name, at: [l.x, l.y], size: 18, align: 'center', light: l.p === must ? 14 : Math.max(7, light(l.p) - 3) });
  if (corner) shapes.push({ text: corner, at: [18, 20], size: 18, light: 8 });
  const two = wide(sub, 18) > 400;
  shapes.push({ text: big, at: [18, two ? 196 : 210], size: 28, bold: true, room: 440 }, { text: sub, at: [18, two ? 235 : 239], size: 18, light: 9, room: 400, lines: 2 });
  g.draw({ shapes, bottom, words: [corner, big, sub, `${list.length > 1 ? short(list.map((p) => p.name).join(', '), 120) : ''}`].filter(Boolean).join('\n') });
}
function example() {
  const spots = [[76, 66, 15, 1], [160, 126, 11, 1], [250, 72, 13, 1], [350, 122, 9], [436, 52, 15], [518, 112, 5]];
  return spots.map(([x, y, light, joined], i) => ({ name: w.sample[i], x, y, light, circle: joined ? 'x' : '' }));
}
function drawSky(g) {
  const sample = example();
  if (!people.length && !banner && phase) return sky(g, sample, { big: w.fade, sub: w.fadeSay, bottom: w.firstKeys, corner: w.example, must: sample[5] });
  if (!people.length && !banner) return sky(g, sample, { big: w.first, sub: w.firstSay, bottom: w.firstKeys, corner: w.example });
  const must = banner ? null : quietest(g), bottom = !people.length && !undo ? w.firstKeys : undo ? w.undoKeys : w.skyKeys;
  if (banner) return sky(g, people, { ...banner, bottom: banner.keys ?? bottom, extra: busy ? VOICE : [] });
  if (must) return sky(g, people, { big: say(w.hello, { n: short(must.name, 14) }), sub: must.note ? `${w.next}${zh ? '：' : ': '}${short(must.note, 34)}` : must.last ? say(w.quiet, { a: ago(daysOf(g, must)) }) : w.notYet, bottom, must });
  sky(g, people, { big: w.shine, sub: people.length > 1 && !people.some((p) => p.circle) ? w.count : w.shineSay, bottom, extra: people.some((p) => p.x > 370 && p.y > 140) ? [] : METEOR });
}
/** One star from close by: how bright it is, its constellation around it, and what to remember. */
function drawStar(g) {
  const p = order[at], n = daysOf(g, p), light = lightOf(g, p), X = 146, Y = 128, r = (24 + light * 4.2) * grow, shapes = [...DUST.filter((d) => d.circle[0] < 286)];
  const inside = (o) => { const dx = (o.x - p.x) * 1.15, dy = (o.y - p.y) * 1.15, k = Math.min(112 / (Math.abs(dx) || 1), 80 / (Math.abs(dy) || 1)); return { x: X + dx * k, y: Y + dy * k }; };
  const near = lines(people).filter((l) => l.includes(p)).map(([a, b]) => (a === p ? b : a));
  for (const o of near) { const e = inside(o), l = lightOf(g, o); const n = short(o.name, 10), half = wide(n, 18) / 2 + 8;
    shapes.push({ path: between({ x: X, y: Y }, e, 10), line: 6, width: 1.5 }, ...star({ x: e.x, y: e.y }, Math.min(10, l)), { text: n, at: [Math.max(half, Math.min(284 - half, e.x)), e.y + (e.y < Y ? -20 : 21)], size: 18, align: 'center', light: 7 }); }
  if (light > 6) shapes.push({ circle: [X, Y, r * 0.62], fill: 1 }, { circle: [X, Y, r * 0.4], fill: 2 });
  shapes.push(sparkle(X, Y, r * 0.55, Math.max(4, light - 5), 45), sparkle(X, Y, r, Math.max(6, light)), { circle: [X, Y, 5 + light * 0.5], fill: Math.max(7, light) });
  if (!p.last || light < 6) shapes.push({ circle: [X, Y, r * 0.8], line: 5, width: 1.5, dash: [3, 7] });
  const name = short(p.name, 18), size = Math.max(28, Math.min(48, Math.floor(262 / wide(name, 1.06)))), when = p.last ? ago(n) : fresh === 'new' ? w.isNew : w.notYet, today = p.last && n < 1;
  const tip = fresh === 'missed' ? w.missed : p.note || (fresh === 'new' && !p.last ? w.isNewSay : today ? w.sayNote : n >= QUIET ? w.small : w.nothing);
  if (p.circle) shapes.push({ icon: 'people', at: [301, 34], size: 20, light: 8 }, { text: p.circle, at: [318, 34], size: 18, light: 8, room: 180 });
  if (order.length > 1) shapes.push({ text: `${at + 1}/${order.length}`, at: [560, 34], size: 18, light: 7, align: 'right' });
  shapes.push({ text: name, at: [290, 80], size, bold: true, room: 272 }, { text: when, at: [291, 124], size: 24, light: today ? 15 : 10, room: 270 }, { path: [291, 152, 560, 152], line: 4 });
  if (p.note && fresh !== 'missed') shapes.push({ icon: 'speech', at: [301, 176], size: 20, light: 8 }, { text: w.next, at: [318, 175], size: 18, light: 8 }, { text: p.note, at: [291, wide(p.note, 24) > 262 ? 218 : 208], size: 24, light: 14, room: 270, lines: 2 });
  else shapes.push({ text: tip, at: [291, 190], size: 20, light: 8, room: 270, lines: 2 });
  g.draw({ shapes, bottom: { lit: w.litKeys, new: w.newKeys, note: w.noteKeys, moved: today ? w.litKeys : w.newKeys }[fresh] ?? (today ? w.todayKeys : w.starKeys), words: `${name}${p.circle ? ` (${p.circle})` : ''}\n${when}\n${p.note && fresh !== 'missed' ? `${w.next}: ${p.note}` : tip}` });
}
const draw = (g) => { drawnDay = dayOf(+g.now()); return view === 'star' ? drawStar(g) : drawSky(g); };

// ---- changes
const copy = () => JSON.parse(JSON.stringify(people));
const keep = (g) => g.save('people', people);
const calm = () => { clearTimeout(timer); timer = null; grow = 1; };
const toSky = (g, b = null) => { view = 'sky'; fresh = ''; banner = b; draw(g); };
/** The star grows to its new brightness: three pictures, and the last one says it all. */
function shineUp(g) {
  calm(); grow = 0.45; draw(g);
  const more = () => { grow = Math.min(1, grow + 0.28); draw(g); timer = grow < 1 ? setTimeout(more, 300) : null; };
  timer = setTimeout(more, 300);
}
function open(g, p, how = '') {
  if (!order.includes(p)) order = around(g, p);
  at = order.indexOf(p); view = 'star'; fresh = how; banner = null;
  if (how === 'new' || how === 'lit') shineUp(g); else draw(g);
}

// ---- what was said
const tidy = (s) => s.replace(/["“”.!?。！？]/g, ' ').replace(/\s+/g, ' ').trim();
const nice = (s) => (/^[a-z]/.test(s) ? s.replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : s);
const firstUp = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const DID = 'talked (?:to|with)|spoke (?:to|with)|spoken (?:to|with)|chatted with|called|phoned|rang|texted|messaged|emailed|wrote(?: to)?|met(?: up)?(?: with)?|saw|seen|visited|heard from|(?:was|been) in touch with|had (?:an? )?(?:\\w+ )?(?:lunch|dinner|breakfast|coffee|tea|drinks?|chat|walk|call|beer) with';
const MET = [new RegExp(`^(?:i |we |i've |we've |i have |we have |just |also )*(?:${DID}) (.+)$`, 'i'),
  /^我?(?:刚才|剛才|刚刚|剛剛|刚|剛)?(?:见了|見了|见到了?|見到了?|见过|見過|遇到了?|联系了|聯繫了|聯絡了|打给|打給|看了|拜访了|拜訪了)(.+?)了?$/,
  /^我?(?:刚才|剛才|刚刚|剛剛|刚|剛)?[和跟与與](.+?)(?:聊|见|見|说了|說了|通了|联系|聯繫|聯絡|吃了|吃饭|吃飯|喝了|打了).*$/, /^我?(?:刚才|剛才|刚刚|剛剛|刚|剛)?[给給](.+?)(?:打了?个?個?(?:电话|電話)|发了?|發了?|写了?信|寫了?信).*$/];
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, 一: 1, 两: 2, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }, WEEK = 'sunday monday tuesday wednesday thursday friday saturday'.split(' ');
/** How many days ago, when it says so, and the words without it. */
function when(t, now) {
  let days = 0;
  const take = (r, of) => { t = t.replace(r, (...m) => { days = of(m); return ' '; }); }, many = (s) => COUNT[s.toLowerCase()] ?? Number(s);
  take(/\s*\b(\d+|an?|one|two|three|four|five|six) (day|week|month)s? ago\b/i, (m) => many(m[1]) * { day: 1, week: 7, month: 30 }[m[2].toLowerCase()]);
  take(/(\d+|[一两兩二三四五六])个?個?(天|周|週|星期|月)前/, (m) => many(m[1]) * ({ 天: 1, 月: 30 }[m[2]] ?? 7));
  take(/\b(?:yesterday(?: morning| afternoon| evening)?|last night)\b|昨天|昨晚/i, () => 1); take(/前天/, () => 2); take(/\blast week\b|上周|上週/i, () => 7);
  take(new RegExp(`\\b(?:on|last) (${WEEK.join('|')})\\b`, 'i'), (m) => (now.getDay() - WEEK.indexOf(m[1].toLowerCase()) + 6) % 7 + 1);
  take(/\b(?:today|tonight|just now|earlier|this (?:morning|afternoon|evening))\b|今天|今早|今晚/i, () => 0);
  return { rest: t.replace(/\s+/g, ' ').replace(/(?<=[\u4e00-\u9fff]) (?=[\u4e00-\u9fff])/g, '').trim(), days };
}
const TALK = /\d|n't\b|\b(?:not|never|nobody|what|hello|hi|hey|yes|no|okay|ok|thanks|thank|hm+|nothing|cancel|stop|did|do|when|who|is|are|the)\b|^我?(?:今天|昨天)?[没沒不]|什么|什麼|知道|你好|谢谢|謝謝|算了|取消/i;     // a sentence, not a name
/** "Anna and Ben from work" -> { names: ['Anna', 'Ben'], circle: 'Work' }; also "I met Anna", "forget Anna" and "ask Anna about her new job". */
function understand(text, now = new Date()) {
  let t = tidy(text), m;
  const known = (s) => [...people].sort((a, b) => b.name.length - a.name.length).find((p) => same(s.slice(0, p.name.length), p.name) && !/^[a-z]/i.test(s.slice(p.name.length)));
  if ((m = /^(?:please )?(?:forget|remove|delete)(?: about)? (.+)$/i.exec(t) ?? /^(?:请|請)?(?:忘掉|忘了|忘記|删掉|刪掉|删除|刪除)(.+)$/.exec(t))) return /^(?:it|that|this|about it)$/i.test(m[1]) ? {} : { forget: nice(m[1].trim()) };
  if ((m = /^(?:ask|remember|remind me to ask)(?: for)? (.+)$/i.exec(t) ?? /^(?:下次)?(?:问问|問問|问|問|记得问|記得問)(.+)$/.exec(t))) {
    const p = known(m[1]), note = p && m[1].slice(p.name.length).replace(/^[\s,:：，]*(?:about |关于|關於)?/i, '').trim();
    if (note) return { note, who: p };
  }
  let met = -1;                                                             // days ago, when they were in touch
  const { rest, days } = when(t, now);
  if ((m = MET.map((r) => r.exec(rest)).find(Boolean))) { met = days; t = m[1]; }
  t = t.replace(/^(?:(?:um|uh|please|add|a star for|new star|this is|it's|my friends?|my|the|her name is|his name is)[\s,，:]+|(?:这是|這是|加上|添加|加|我的朋友|我朋友|我的)[\s,，:]*)+/i, '').replace(/^(?:sister|brother|cousin|friend|neighbou?r|colleague|wife|husband|son|daughter|boss|partner) (?=\S)(?!and |from |at |in )/i, '');
  let circle = '';
  if ((m = /^(.+?),?\s+(?:(?:is|are|who is|who i know|who we know|i know|i met)\s+)?(?:from|at|in)\s+(?:the |my |our )?(.+)$/i.exec(t))) [, t, circle] = m;
  else if ((m = /^(.{1,8}?)的(.+)$/.exec(t) ?? /^([\u4e00-\u9fff]{0,4}(?:同事|同学|同學|邻居|鄰居))([\u4e00-\u9fff]{2,4})$/.exec(t))) [, circle, t] = m;
  else if ((m = /^([\u4e00-\u9fff]{2,4})是(?:我的?)?([\u4e00-\u9fff]{2,6})$/.exec(t))) [, t, circle] = m;
  const names = t.split(/\s*[,，、]\s*(?:and\s+)?|\s+(?:and|next|then)\s+|下一个|下一個|还有|還有|(?<=[\u4e00-\u9fff])[和跟](?=[\u4e00-\u9fff])/i).map((s) => s.replace(/^我的/, '').trim()).filter(Boolean).map(nice);
  return names.length && names.every((s) => s.split(' ').length <= 3 && short(s, 26) === s && !TALK.test(s)) ? { names, circle: short(nice(circle), 20), met } : {};
}
function change(g, heard) {
  const before = copy(), missing = (b, s) => toSky(g, { big: b, sub: s });
  undo = null;
  if (heard.note) { heard.who.note = firstUp(short(heard.note, 70)); undo = before; keep(g); return open(g, heard.who, 'note'); }
  if (heard.forget) {
    const p = people.find((o) => same(o.name, heard.forget));
    if (!p) return missing(say(w.unknown, { n: short(heard.forget, 12) }), w.noNameSay);
    people = people.filter((o) => o !== p); order = []; undo = before; keep(g);
    return toSky(g, { big: say(w.gone, { n: short(p.name, 12) }), sub: w.goneSay });
  }
  if (!heard.names) return missing(w.noName, w.noNameSay);
  let last = null, added = 0, moved = 0;
  for (const name of heard.names) {
    let p = people.find((o) => same(o.name, name));
    if (!p && people.length >= MOST) { if (last) break; return missing(w.full, w.fullSay); }
    if (!p) { p = { name, circle: heard.circle, since: +g.now(), last: null, note: '' }; place(p, people); people.push(p); added++; }
    else if (heard.circle && heard.met < 0 && !same(p.circle, heard.circle)) { p.circle = heard.circle; place(p, people.filter((o) => o !== p)); moved++; }
    if (heard.met >= 0) { p.last = Math.max(p.last ?? 0, daysAgo(g, heard.met)); moved++; }
    last = p;
  }
  order = [];
  if (added || moved) { undo = before; keep(g); }
  open(g, last, heard.met === 0 ? 'lit' : heard.met > 0 ? 'moved' : added ? 'new' : moved ? 'moved' : '');
}
async function hear(g, hint, waiting, then, keys = w.speak) {
  busy = true; calm(); view = 'sky'; banner = { big: waiting, sub: hint, keys }; draw(g);
  let text = null, wrong = '';
  try { text = (await g.listen(hint) ?? '').trim(); } catch (error) { wrong = error.message; }
  busy = false; banner = null;
  if (wrong) return toSky(g, { big: w.trouble, sub: wrong });
  then(text);
}
function takeBack(g) {
  const name = order[at]?.name; calm();
  people = undo; undo = null; order = []; keep(g);
  const p = view === 'star' && people.find((o) => o.name === name);
  if (p) open(g, p); else toSky(g);
}
/** Swipes go round: the sky, then each star, the quietest first, then the sky again. */
function move(g, by) {
  calm(); undo = null; fresh = '';
  if (!people.length) { banner = null; phase = 1 - phase; return draw(g); }
  if (view === 'sky') { order = around(g); at = by > 0 ? 0 : order.length - 1; view = 'star'; banner = null; return draw(g); }
  at += by;
  if (at < 0 || at >= order.length) toSky(g); else draw(g);
}

app({
  start(g) {
    zh = g.lang.startsWith('zh'); w = zh ? WORDS.zh : WORDS.en;
    if (g.lang === 'zh-Hant') w = JSON.parse([...JSON.stringify(w)].map((c) => TRAD[c] ?? c).join(''));
    people = g.load('people', []); view = 'sky'; order = []; at = 0; fresh = ''; undo = null; banner = null; busy = false; draw(g);
  },
  async tap(g) {
    if (busy) return;
    if (view === 'sky') return hear(g, people.length ? w.hintMore : w.hint, w.wait, (text) => (text ? change(g, understand(text, g.now())) : toSky(g, { big: w.noName, sub: w.noNameSay })), people.length ? w.more : w.speak);
    const p = order[at];
    if (p.last && daysOf(g, p) < 1) {
      return hear(g, say(w.noteHint, { n: short(p.name, 14) }), say(w.noteWait, { n: short(p.name, 12) }), (text) => {
        if (!text) return open(g, p, 'missed');
        undo = copy(); p.note = firstUp(short(text.replace(/[.。]$/, ''), 70)); keep(g); open(g, p, 'note');
      });
    }
    undo = copy(); p.last = +g.now(); keep(g); open(g, p, 'lit');
  },
  up(g) { if (busy) return; if (undo) takeBack(g); else move(g, -1); },
  down(g) { if (!busy) move(g, 1); },
  tick(g) {
    if (!busy && drawnDay && dayOf(+g.now()) !== drawnDay) { calm(); fresh = ''; undo = null; return draw(g); }   // midnight
    if (view !== 'sky' || busy || banner || !people.length || !quietest(g)) return;
    if (Math.floor(g.now() / 1000) % 2) return;                             // the twinkle: one picture every two seconds
    phase = 1 - phase; draw(g);
  },
});
