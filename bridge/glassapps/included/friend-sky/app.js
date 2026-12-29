// Friend Sky: your people as stars. A star is bright when you were in touch and fades with the weeks;
// one of the faint ones twinkles: "Say hello to Ben?". Friends of one circle are a constellation.
// Kept on this computer: names, circles, the last day in touch and one line for next time.
const WORDS = {
  en: {
    example: 'An example', first: 'Your people, as stars', firstSay: 'Say a name to begin. The names you say are kept on this computer only.', firstKeys: 'Tap: say a name   Swipe: how it works', fade: 'Quiet friends grow faint', fadeSay: 'Be in touch, and they light up again.',
    hint: 'A name, or "Anna from work"', hintMore: 'A name, or "I met Anna"', noteHint: 'About {n}, like: "has a new job"', more: 'Or: "forget Anna", "ask Anna about her trip"', speak: 'Just say it', wait: 'Listening...', noteWait: 'Listening for {n}...',
    hello: 'Say hello to {n}?', quiet: 'Last in touch: {a}', shine: 'All your stars are bright', shineSay: 'Nobody has been quiet for long.', count: 'Say "Ben from work" to join a circle.',
    skyKeys: 'Tap: add a star   Swipe: see each one', undoKeys: 'Tap: add a star   Up: undo   Down: see each',
    news: '{n} new stars', oneNew: 'One new star', newsSay: 'Who did you talk to today?', pale: 'Some stars are fading', paleSay: 'A short hello keeps them bright.', which: 'Which {n}?', whichSay: 'Say "{n} from {c}".', whose: 'Whose note?', whoseSay: 'Say "clear the note for Anna".', other: 'Another {n}. Talked today? Then tap.', before: 'Last time',
    noName: 'I did not catch a name', noNameSay: 'Try "Anna", or "Anna from work".', full: 'Your sky is full', fullSay: 'Say "forget" and a name to make room.', trouble: 'That did not work',
    gone: '{n} has left your sky', goneSay: 'Swipe up to bring the star back.', unknown: 'No star called {n}',
    isNew: 'A new star', today: 'In touch today', ago: '{a}', notYet: 'No hello yet', next: 'For next time', nothing: 'Nothing to remember yet', isNewSay: 'Talked today? Then tap.', missed: 'I did not hear anything. Tap to try again.', small: 'A short hello is enough', sayNote: 'Tap and say what to ask next time',
    keys: { met: 'Tap: in touch today', next: 'Tap: for next time', again: 'Tap: say it again', undo: 'Up: undo', downSky: 'Down: sky', down: 'Down: next', sky: 'Swipe: sky', star: 'Swipe: next star' },
    heard: 'In touch {a}', bright: 'This star is bright again.', whichHeard: 'Nothing noted yet. Say "I met {n} from {c}".',
    days: '{x} days ago', yesterday: 'Yesterday', weeks: '{x} weeks ago', months: '{x} months ago', year: 'Over a year ago', sample: ['Anna', 'Ben', 'Maya', 'Leo', 'Grandma', 'Tom'],
  },
  zh: {
    example: '例子', first: '朋友，就是星星', firstSay: '说一个名字就开始。名字只留在这台电脑上。', firstKeys: '轻点：说一个名字   滑动：怎么看', fade: '久不联系，星星会变暗', fadeSay: '联系一次，它又亮起来。',
    hint: '一个名字，或“同事的小明”', hintMore: '一个名字，或“今天见了小明”', noteHint: '下次想问{n}什么，比如：“新工作”', more: '也可以说：“忘掉小明”，“问小明旅行的事”', speak: '直接说就好', wait: '正在听……', noteWait: '正在听，关于{n}……',
    hello: '跟{n}打个招呼？', quiet: '上次联系：{a}', shine: '每颗星都很亮', shineSay: '最近大家都有联系。', count: '说“同事的小明”，就能连成星座。',
    skyKeys: '轻点：添一颗星   滑动：逐个看', undoKeys: '轻点：添一颗星   上滑：撤回   下滑：逐个看',
    news: '{n}颗新星', oneNew: '一颗新星', newsSay: '今天和谁聊过？', pale: '有些星星在变暗', paleSay: '简单问候一声，它们就会亮着。', which: '哪一个{n}？', whichSay: '说“{c}的{n}”。', whose: '谁的提醒？', whoseSay: '说“删掉小明的提醒”。', other: '又一个{n}。今天联系过？轻点一下。', before: '上次说到',
    noName: '没有听清名字', noNameSay: '试试“小明”，或“同事的小明”。', full: '星空满了', fullSay: '已有24颗星。说“忘掉”加名字，可以空出位置。', trouble: '刚才没有成功',
    gone: '{n}离开了你的星空', goneSay: '上滑可以找回这颗星。', unknown: '没有叫{n}的星星',
    isNew: '一颗新星', today: '今天联系过', ago: '{a}', notYet: '还没打过招呼', next: '下次记得', nothing: '还没有要记的事', isNewSay: '今天联系过？轻点一下。', missed: '没有听到声音。轻点再试。', small: '简单问候一声就好', sayNote: '轻点一下，说说下次想问什么',
    keys: { met: '轻点：今天联系过', next: '轻点：下次记得', again: '轻点：重说', undo: '上滑：撤回', downSky: '下滑：星空', down: '下滑：下一颗', sky: '滑动：星空', star: '滑动：下一颗' },
    heard: '{a}联系过', bright: '这颗星又亮起来了。', whichHeard: '还没有记下。说“我见了{c}的{n}”。',
    days: '{x}天前', yesterday: '昨天', weeks: '{x}周前', months: '{x}个月前', year: '一年多以前', sample: ['小安', '小本', '美雅', '小乐', '奶奶', '阿通'],
  },
};
// Our own words in Traditional characters; names stay as they were heard.
const TRAD = Object.fromEntries([...'说个开这台电脑点动么联系会变来问听关于颗连销没试满刚离过还记简单声乐见谁们着删轻这'].map((c, i) => [c, '說個開這臺電腦點動麼聯繫會變來問聽關於顆連銷沒試滿剛離過還記簡單聲樂見誰們著刪輕這'[i]]));
const MOST = 24, QUIET = 14, DAY = 86400000;
let w, zh, people = [], view = 'sky', order = [], at = 0, fresh = '', undo = null, banner = null, phase = 0, busy = false, timer = null, stirred = 0, grow = 1, drawnDay = 0, walking = false, heard = '';   // heard: a sentence with the app not open, 'done' or 'look'

const say = (s, o = {}) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const short = (s, most) => { let out = '', n = 0; for (const c of s) { n += c > '\u2e7f' ? 2 : 1; if (n > most) return `${out.trim()}…`; out += c; } return out; };
const wide = (s, size) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 1 : 0.58), 0) * size;
/** The Traditional characters of names as simplified ones: 媽媽 is 妈妈. */
const SIMPLE = Object.fromEntries('媽妈爺爷陳陈張张劉刘楊杨黃黄趙赵吳吴孫孙馬马許许鄭郑羅罗葉叶蘇苏盧卢蔣蒋鄧邓馮冯蕭萧韓韩歐欧鐘钟偉伟強强軍军華华國国麗丽榮荣傑杰寶宝龍龙鳳凤飛飞紅红艷艳豔艳蘭兰蓮莲靜静潔洁瓊琼瑩莹慶庆東东勝胜義义賢贤誠诚學学衛卫雲云風风嬌娇婭娅穎颖賓宾濤涛澤泽潤润銳锐輝辉燁烨曉晓夢梦樂乐貝贝會会員员師师親亲鄰邻醫医'.match(/../gu).map((p) => [p[0], p[1]]));
const plainName = (s) => s.toLowerCase().replace(/[一-鿿]/g, (c) => SIMPLE[c] ?? c);
const same = (a, b) => plainName(a) === plainName(b);
/** The people of that name: two friends may share one, in different circles. */
const called = (name) => people.filter((p) => same(p.name, name));
const titleOf = (p) => (p.circle && called(p.name).length > 1 ? `${p.name} (${p.circle})` : p.name);
/** What to remember is for next time until they were in touch again. */
const isNext = (p) => Boolean(p.note) && !(p.last > (p.noted ?? Infinity));

// ---- days
const dayOf = (ms) => { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const daysOf = (g, p) => Math.max(0, dayOf(+g.now()) - dayOf(p.last ?? p.since));
function ago(n) {
  if (n < 1) return w.today; if (n < 2) return w.yesterday; if (n < 14) return say(w.days, { x: n }); if (n < 60) return say(w.weeks, { x: Math.floor(n / 7) });
  return n < 365 ? say(w.months, { x: Math.floor(n / 30) }) : w.year;
}
/** "In touch 3 weeks ago" */
const touchedOn = (n) => (n < 1 ? w.today : say(w.heard, { a: ago(n).toLowerCase() }));
/** The same time, some days ago: by the calendar, so that a change of the clocks moves no day. */
const daysAgo = (g, n) => { const d = g.now(); d.setDate(d.getDate() - n); return +d; };
/** How bright, 4 to 15. A new star fades from the day it was added; a first hello makes it brighter still. */
const lightOf = (g, p) => { const n = daysOf(g, p); return !p.last && n < 8 ? 11 : n < 1 ? 15 : n < 4 ? 13 : n < 8 ? 11 : n < 15 ? 9 : n < 31 ? 7 : n < 61 ? 5 : 4; };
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
    const name = short(titleOf(p), 12), half = wide(name, 18) / 2 + 3, more = light(p) > 10 || p === must ? 7 : 0;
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
  { area: [330, 250, 400, 245, 470, 236, 530, 233, 580, 240, 580, 250], fill: 1 }, { path: [330, 249, 400, 245, 470, 236, 530, 233, 580, 240], smooth: true, line: 7, width: 2 },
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
  for (const l of labels(list, joins, must, light)) shapes.push({ text: l.name, at: [l.x, l.y], size: 20, align: 'center', light: l.p === must ? 14 : Math.max(7, light(l.p) - 3) });
  if (corner) shapes.push({ text: corner, at: [16, 18], size: 20, light: 4 });
  const two = wide(sub, 18) > 400;
  shapes.push({ text: big, at: [16, two ? 196 : 210], size: 24, bold: true, room: 440 }, { text: sub, at: [16, two ? 235 : 239], size: 20, light: 4, room: 400, lines: 2 });
  g.draw({ shapes, bottom, words: [corner, big, sub, `${list.length > 1 ? short(list.map(titleOf).join(', '), 120) : ''}`].filter(Boolean).join('\n') });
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
  if (must) return sky(g, people, { big: say(w.hello, { n: short(titleOf(must), 16) }), sub: isNext(must) ? `${w.next}${zh ? '：' : ': '}${short(must.note, zh ? 32 : 23)}` : must.last ? say(w.quiet, { a: ago(daysOf(g, must)) }) : w.notYet, bottom, must });
  const news = people.filter((p) => !p.last).length;
  if (news) return sky(g, people, { big: news > 1 ? say(w.news, { n: news }) : w.oneNew, sub: w.newsSay, bottom });
  if (people.some((p) => lightOf(g, p) < 11)) return sky(g, people, { big: w.pale, sub: w.paleSay, bottom });
  sky(g, people, { big: w.shine, sub: people.length > 1 && !people.some((p) => p.circle) ? w.count : w.shineSay, bottom, extra: people.some((p) => p.x > 370 && p.y > 140) ? [] : METEOR });
}
/** One star from close by: how bright it is, its constellation around it, and what to remember. */
function drawStar(g) {
  const p = order[at], n = daysOf(g, p), light = lightOf(g, p), X = 146, Y = 128, r = (24 + light * 4.2) * grow, shapes = [...DUST.filter((d) => d.circle[0] < 286)];
  const inside = (o) => { const dx = (o.x - p.x) * 1.15, dy = (o.y - p.y) * 1.15, k = Math.min(112 / (Math.abs(dx) || 1), 80 / (Math.abs(dy) || 1)); return { x: X + dx * k, y: Y + dy * k }; };
  const near = lines(people).filter((l) => l.includes(p)).map(([a, b]) => (a === p ? b : a));
  for (const o of near) { const e = inside(o), l = lightOf(g, o); const n = short(o.name, 10), half = wide(n, 18) / 2 + 8;
    shapes.push({ path: between({ x: X, y: Y }, e, 10), line: 6, width: 1.5 }, ...star({ x: e.x, y: e.y }, Math.min(10, l)), { text: n, at: [Math.max(half, Math.min(284 - half, e.x)), e.y + (e.y < Y ? -20 : 21)], size: 20, align: 'center', light: 4 }); }
  if (light > 6) shapes.push({ circle: [X, Y, r * 0.62], fill: 1 }, { circle: [X, Y, r * 0.4], fill: 2 });
  shapes.push(sparkle(X, Y, r * 0.55, Math.max(4, light - 5), 45), sparkle(X, Y, r, Math.max(6, light)), { circle: [X, Y, 5 + light * 0.5], fill: Math.max(7, light) });
  if (!p.last || light < 6) shapes.push({ circle: [X, Y, r * 0.8], line: 5, width: 1.5, dash: [3, 7] });
  const name = short(p.name, 18), size = Math.max(28, Math.min(48, Math.floor(262 / wide(name, 1.06)))), when = p.last ? (heard ? touchedOn(n) : ago(n)) : fresh === 'new' ? w.isNew : w.notYet, today = p.last && n < 1;
  const tip = heard && !p.note ? (heard === 'done' && light > 10 ? w.bright : n >= QUIET ? w.small : w.nothing) : fresh === 'missed' ? w.missed : p.note || (fresh === 'new' && !p.last ? (called(p.name).length > 1 ? say(w.other, { n: short(p.name, 12) }) : w.isNewSay) : today ? w.sayNote : n >= QUIET ? w.small : w.nothing);
  if (p.circle) shapes.push({ icon: 'people', at: [301, 34], size: 20, light: 8 }, { text: p.circle, at: [318, 34], size: 20, light: 4, room: 180 });
  if (walking && order.length > 1) shapes.push({ text: `${at + 1}/${order.length}`, at: [560, 34], size: 20, light: 4, align: 'right' });
  const [noteAs, fit] = noteSize(p.note), rows = noteAs < 20 ? 4 : fit, up = rows > 3 ? 1 : 0;             // a long note is written smaller, never cut
  shapes.push({ text: name, at: [290, 80 - up * 10], size, bold: true, room: 272 }, ...(heard === 'done' ? [{ icon: 'check', at: [303, 124 - up * 18], size: 26 }] : []), { text: when, at: [heard === 'done' ? 322 : 291, 124 - up * 18], size: heard ? 20 : 24, light: today || heard === 'done' ? 15 : 4, room: heard === 'done' ? 240 : 270 }, { path: [291, 152 - up * 24, 560, 152 - up * 24], line: 4 });
  const label = isNext(p) ? w.next : w.before;
  if (p.note && fresh !== 'missed') {
    shapes.push({ icon: 'speech', at: [301, [176, 176, 176, 169, 144][rows]], size: 20, light: 8 }, { text: label, at: [318, [175, 175, 175, 168, 143][rows]], size: 20, light: 4 }, { text: p.note, at: [291, [208, 208, 218, 216, 205][rows]], size: noteAs, light: isNext(p) ? 15 : 4, room: 270, lines: 4 });
  } else shapes.push({ text: tip, at: [291, 190], size: 20, light: 4, room: 270, lines: 2 });
  const k = w.keys, tap = !today ? k.met : fresh === 'note' ? k.again : k.next;
  g.draw({ shapes, bottom: [tap, ...(undo ? [k.undo, walking ? k.down : k.downSky] : [walking ? k.star : k.sky])].join('   '), words: `${name}${p.circle ? ` (${p.circle})` : ''}\n${when}\n${p.note && fresh !== 'missed' ? `${label}: ${p.note}` : tip}` });
}
/** How many lines a text takes in the 270 dots beside a star, reckoned a little too wide. */
function rowsOf(t, size) {
  let rows = 1, line = 0;
  for (const piece of t.match(/[\u2e80-\uffff]|[^\s\u2e80-\uffff]+\s*|\s+/g) ?? []) { const own = wide(piece.trimEnd(), size); if (line && line + own > 268) { rows++; line = 0; } line += wide(piece, size); }
  return rows;
}
const noteSize = (t) => [[24, 2], [20, 3], [18, 4]].map(([size, most]) => [size, rowsOf(t, size), most]).find(([, rows, most]) => rows <= most) ?? [18, 4];
/** As much of a note as the glasses show, in whole words. */
function noteOf(said) {
  let t = firstUp(said.replace(/\s+/g, ' ').replace(/[.。]$/, '').trim());
  t = t.replace(/[^\s\u2e80-\uffff]{24,}/g, (word) => `${word.slice(0, 22)}…`);
  if (rowsOf(t, 18) <= 4) return t;
  while (rowsOf(`${t}…`, 18) > 4) t = t.replace(/(?:\s*[^\s\u2e80-\uffff]+|\s*[\u2e80-\uffff])\s*$/, '');
  return `${t.replace(/[\s,，、]+$/, '')}…`;
}
const draw = (g) => { drawnDay = dayOf(+g.now()); return view === 'star' ? drawStar(g) : drawSky(g); };

// ---- changes
const copy = () => JSON.parse(JSON.stringify(people));
const keep = (g) => g.save('people', people);
const calm = () => { clearTimeout(timer); timer = null; grow = 1; };
const toSky = (g, b = null) => { stirred = +g.now(); view = 'sky'; walking = false; fresh = ''; banner = b; draw(g); };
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
const tidy = (s) => s.replace(/’/g, "'").replace(/["“”.!?。！？]/g, ' ').replace(/\s+/g, ' ').trim();
const nice = (s) => (/^[a-z]/.test(s) ? s.replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : s);
const firstUp = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const NOW = '(?:刚才|剛才|刚刚|剛剛|刚|剛)?', MEAL = 'lunch|dinner|breakfast|brunch|coffee|tea|drinks?|chat|walk|call|beer|ice cream|picnic|party|time|day|evening|weekend';
const DID = `talked (?:to|with)|spoke (?:to|with)|spoken (?:to|with)|chatted (?:to|with)|called|phoned|rang|facetimed|texted|messaged|e-?mailed|wrote(?: an? \\w+)?(?: to)?|sent an? \\w+ to|met(?: up)?(?: with)?|saw|seen|visited|went to see|bumped into|ran into|heard from|got an? \\w+ from|(?:was|been|am) (?:with|in touch with)|(?:(?:was|been|got|get) )?(?:on|off) the phone (?:to|with)|(?:had )?(?:an? )?(?:\\w+ )?(?:${MEAL}) with`;
const DOES = 'had|went|met|talked|spoke|ate|saw|spent|got|did|caught|hung|played|sang|ran|made|took|drove', PAST = `${DOES}|(?!need|work|liv|stud)\\w+ed`;
const CAME = 'called|phoned|rang|texted|messaged|e-?mailed|facetimed|wrote|visited|came|(?:dropped|stopped|popped) (?:by|in|over|round)|stayed|(?:sent|gave|invited|helped|hugged|told|asked|met) (?:up with )?(?:me|us)|met up|(?:talked|spoke) (?:to|with) (?:me|us)|cooked for (?:me|us)|(?:is|was) (?:here|over|round)';
const ZHDO = '聊|见|見|说|說|通了|通话|通話|联系|聯繫|聯絡|吃|喝|打|逛|散步|看|玩|走|爬|唱|碰';
/** Ways to say that you were in touch; each finds whom. */
const MET = [new RegExp(`^(?:(?:i|we|i've|we've|i have|we have|i'm|just|also|finally|then|so|oh|and|well|have) )*(?:${DID}) (.+)$`, 'i'),
  new RegExp(`^(?:i|we|just|${PAST})\\b(?=.*\\b(?:${PAST})\\b|${PAST}).*?\\bwith (.+)$`, 'i'),
  new RegExp(`^(.+?) and (?:i|me|myself) (?:just |both |also |finally )*(?:${PAST})\\b.*$`, 'i'), new RegExp(`^(?:me|i|myself) and (.+?) (?:just |both |also |finally )*(?:${PAST})\\b.*$`, 'i'),
  new RegExp(`^(.+?) (?:just |finally |also |has |then |even |kindly )*(?:${CAME})\\b.*$`, 'i'),
  new RegExp(`^我?${NOW}(?:见了|見了|见到了?|見到了?|见过|見過|遇到了?|遇见了?|遇見了?|碰到了?|联系了|聯繫了|聯絡了|打给|打給|打了?[个個]?(?:电话|電話)[给給]|发了?(?:消息|短信|微信)给|發了?(?:訊息|簡訊)給|去?看了|去?看望了?|拜访了|拜訪了)(.+?)(?:了|一面|一次|一下|去.*|一起.*)?$`),
  new RegExp(`^(?:我们?|我們)?${NOW}[和跟与與](.+?)(?:一起|一块儿?|一塊兒?|出去|又|也|刚|剛|去|在.{1,5}?|用|视频|視訊|通过|约了?|約了?)*(?:${ZHDO}).*$`), new RegExp(`^(.+?)[和跟与與]我们?(?:一起|出去|又|刚|剛|去|在.{1,5}?)*(?:${ZHDO}).*$`),
  new RegExp(`^我?${NOW}[给給](?!我)(.+?)(?:打|发|發|写|寫|送|寄|做).*$`),
  /^(.+?)(?:刚才|剛才|刚刚|剛剛|刚|剛|又|也|终于|終於|主动|主動)*(?:[给給]我|打了?[个個]?(?:电话|電話)|打[来來]|[来來](?:看|了|找|过|過|我|电|電|家|玩)|找我|到我|[请請陪约約帮幫回]了?我|(?:联系|聯繫|聯絡)了?我|发了?(?:消息|短信|微信)|發了?(?:訊息|簡訊)).*$/];
/** Words of being in touch, for a sentence that fits none of those but names somebody in the sky. */
const TOUCH = new RegExp(`\\b(?:${CAME}|${MEAL}|call|text|message|phone|visit|met|meeting|saw|seen|see|talked|talk|spoke|with me|with us|together|hugs?|caught up|hung out|helped|told|cooked for)\\b|电话|電話|见|見|吃饭|吃飯|吃了|喝|聊|联系|聯繫|聯絡|通话|通話|视频|視訊|消息|訊息|短信|簡訊|微信|来看|來看|来了|來了|来我|來我|看望|拜访|拜訪|散步|一起|找我|遇|碰`, 'i');
/** Not in touch, or not yet. */
const NOT = /n't\b|\b(?:not|never|nobody|no one|tomorrow|next (?:week|month|time|year)|should|must|(?:want|need|have|going|forgot|tried|like|love) to|gonna|(?:did|have|should|can|when) (?:i|we)|i'll|we'll|(?:i|we) (?:will|may|might|could|would|can)|will (?:call|meet|see|visit|text|write|talk|have|come|phone))\b|[没沒]|不(?![少错錯])|明天|后天|後天|下周|下週|下个|下個|想[见見给給找约約去和跟]|[要会會][去给給见見打找和跟]|忘了|吗|嗎|什么|什麼/i;
const CLEAR = /^(?:(?:please )?(?:nothing(?: at all| more)?|none|no note|clear|remove|delete|(?:clear|remove|delete|erase|forget|drop)(?: the| this| that| my| her| his)?(?: (?:note|reminder|line|it|that|this|one))?)|[没沒]有?了?|[没沒](?:什么|什麼)了?|不用了?|[请請]?(?:清除|清空|删掉|刪掉|删除|刪除|不要)(?:了|它|[这這]条|這條|提醒|备注|備註)*)$/i;
const COUNT = { a: 1, an: 1, one: 1, two: 2, 'a couple of': 2, 'a few': 3, three: 3, four: 4, five: 5, six: 6, 一: 1, 两: 2, 兩: 2, 二: 2, 三: 3, 几: 3, 幾: 3, 四: 4, 五: 5, 六: 6 }, WEEK = 'sunday monday tuesday wednesday thursday friday saturday'.split(' '), PART = '(?: morning| afternoon| evening| night)?';
/** How many days ago, when it says so, and the words without it. */
function when(t, now) {
  let days = 0;
  const take = (r, of) => { t = t.replace(r, (...m) => { days = of(m); return ' '; }); }, many = (s) => COUNT[s.toLowerCase()] ?? Number(s);
  take(/\s*\b(\d+|a couple of|a few|an?|one|two|three|four|five|six) (day|week|month)s? ago\b/i, (m) => many(m[1]) * { day: 1, week: 7, month: 30 }[m[2].toLowerCase()]);
  take(/(\d+|[一两兩二三几幾四五六])个?個?(天|周|週|星期|月)前/, (m) => many(m[1]) * ({ 天: 1, 月: 30 }[m[2]] ?? 7));
  take(new RegExp(`\\b(?:yesterday${PART}|last night)\\b|昨天|昨晚`, 'i'), () => 1); take(/前天/, () => 2); take(/\b(?:the other day|recently|lately)\b|前几天|前幾天|最近/i, () => 3); take(/\blast week(?:end)?\b|上周末?|上週末?/i, () => 7);
  take(new RegExp(`\\b(?:(?:on|last|this) )+(${WEEK.join('|')})${PART}\\b`, 'i'), (m) => (now.getDay() - WEEK.indexOf(m[1].toLowerCase()) + 6) % 7 + 1);
  if (TOUCH.test(t)) take(new RegExp(`\\b(${WEEK.join('|')})${PART}\\b`, 'i'), (m) => (now.getDay() - WEEK.indexOf(m[1].toLowerCase()) + 6) % 7 + 1);
  take(/\b(?:today|tonight|just now|earlier|this (?:morning|afternoon|evening))\b|今天|今早|今晚|早上|上午|中午|下午|晚上/gi, () => days);
  return { rest: t.replace(/\s+/g, ' ').replace(/(?<=[\u4e00-\u9fff]) (?=[\u4e00-\u9fff])/g, '').trim(), days };
}
/** "Anna for lunch and we laughed" -> "Anna": what follows a name in a sentence. The circle after "from" stays. */
function cutTail(t) {
  t = t.replace(/\s+(?:for|over|about|at|in|on|by|to|during|after|before|because|while|when|where|but|so|since|until|via|through|into|near|with|who|which|that|as|this|last)\s.*$/, '').replace(/\s+and\s+(?:i|I|she|he|they|we|it|her|his|had|talked|went|then|also|the|a|an|our|then)\s.*$/, '');
  for (let was = ''; was !== t;) { was = t; t = t.replace(/[\s,，]+(?:back|again|today|first|together|too|also|briefly|quickly|finally|randomly|there|here|online|as well|at last|a lot|a bit|morning|afternoon|evening|night|noon|once|twice|outside|home|on|in|up|over)$/, ''); }
  return t;
}
const TITLE = /^(?:de|da|der|den|van|von|del|di|du|la|le|el|al|bin|of|aunt|auntie|uncle|grandma|grandpa|granny|mum|mom|dad|mrs?|ms|dr|miss|big|little|old|baby|cousin|sister|brother|friend|neighbou?r|coach|.+'s)$/;
const TALK = new RegExp(`\\d|n't\\b|\\b(?:not|never|nobody|somebody|someone|everybody|everyone|anyone|people|friends|name|note|what|hello|hi|hey|yes|no|okay|ok|thanks|thank|hm+|nothing|cancel|stop|did|do|when|who|how|why|is|are|am|the|that|this|i|i'm|i've|me|we|us|you|he|she|they|him|her|them|it|its|it's|my|our|your|remember|${CAME}|${DOES}|${MEAL}|come|comes|has|have|gets?|gone|goes|going|was|were|be|been|said|says|loves?|likes?|wants?|needs?|works?|lives?|birthday|phone|back|again|today|yesterday|for|about|with|but|or|to|from|at|on|by|if|because|really|very|sick|ill|happy|sad|tired|there|here|visit|hospital|married)\\b`, 'i');
const ZHTALK = /[我你他她它您咱删刪]|去掉|改成|生日|今天|昨天|明天|电话|電話|天气|天氣|[了着著吗嗎呢吧啊]$|吃|喝|聊|说|說|见|見|打|[给給]|去|在|很|的|知道|怎么|怎麼|什么|什麼|你好|谢谢|謝謝|算了|取消|没|沒|不|结婚|結婚|生病|住院|搬家|工作/;
/** A name, and not a piece of a sentence: "Anna", "Aunt May", "Leonardo da Vinci", but not "Anna called me" or "Mum back". */
const isName = (s) => { const list = s.split(' '); return /\p{L}/u.test(s) && list.length <= 3 && short(s, 26) === s && !TALK.test(s) && !/^\p{Ll}.* \w+ed$/u.test(s) && !ZHTALK.test(s) && !/[\u4e00-\u9fff]{8}/.test(s) && (!/\p{Lu}/u.test(s) || list.every((x) => !/^\p{Ll}/u.test(x) || TITLE.test(x))); };
/** Who of the sky the text begins with, also "Anna from work" and 同事的小明; `many` when two share that name. */
function startsWith(s) {
  for (const p of people) if (p.circle && same(s.slice(0, p.circle.length), p.circle)) { const t = s.slice(p.circle.length).replace(/^的/, ''); if (t && /[\u4e00-\u9fff]/.test(t) && same(t.slice(0, p.name.length), p.name)) return { p, rest: t.slice(p.name.length) }; }
  const first = [...people].sort((a, b) => b.name.length - a.name.length).find((p) => same(s.slice(0, p.name.length), p.name) && (/[\u4e00-\u9fff]$/.test(p.name) || !/^\p{L}/u.test(s.slice(p.name.length))));
  if (!first) return null;
  const rest = s.slice(first.name.length), all = called(first.name), from = /^,? from (?:the |my |our )?/i.exec(rest)?.[0];
  const p = from && all.find((o) => o.circle && same(rest.slice(from.length, from.length + o.circle.length), o.circle));
  return p ? { p, rest: rest.slice(from.length + p.circle.length) } : { p: first, rest, many: all.length > 1 };
}
/** The people of the sky who are named somewhere in a sentence. */
function named(t) {
  const low = !/\p{Lu}/u.test(t.replace(/\bI\b/g, '')), out = [];
  for (const p of [...people].sort((a, b) => b.name.length - a.name.length)) {
    const han = /[\u4e00-\u9fff]/.test(p.name), at = han ? t.indexOf(p.name) : (low && p.name.length > 2 ? t.toLowerCase().search(new RegExp(`(?<!\\p{L})${plain(p.name.toLowerCase())}(?!\\p{L}|'s)`, 'u')) : t.search(new RegExp(`(?<!\\p{L})${plain(p.name)}(?!\\p{L}|'s)`, 'u')));
    if (at < 0) continue;
    if (!out.some((o) => same(o, p.name))) out.push(p.name);
    t = `${t.slice(0, at)} ${t.slice(at + p.name.length)}`;
  }
  return out;
}
const plain = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const AND = /\s*[,，、]\s*(?:and\s+)?|\s+(?:and|next|then)\s+|下一个|下一個|还有|還有|(?<=[\u4e00-\u9fff])[和跟](?=[\u4e00-\u9fff])/i;
/** "Ben from work and Anna from school": the names, and the circle of each. */
function namesOf(t, met) {
  t = t.replace(/^(?:(?:um|uh|please|add|a star for|new star|this is|it's|my friends?|my|the|her name is|his name is)[\s,，:]+|(?:这是|這是|加上|添加|加|我的朋友|我朋友|我的|我(?=[妈媽爸奶爷爺哥姐弟妹老同]))[\s,，:]*)+/i, '').replace(/^(?:sister|brother|cousin|friend|neighbou?r|colleague|wife|husband|son|daughter|boss|partner) (?=\S)(?!and |from |at |in )/i, '');
  const parts = t.split(AND).filter(Boolean), names = [], circles = [];
  const add = (list, circle) => list.split(AND).map((s) => s.replace(/^(?:我的|my )/i, '').trim()).filter(Boolean).forEach((raw) => {
    const known = startsWith(raw), s = known && /^\s+\p{Ll}/u.test(known.rest) ? known.p.name : raw;          // "anna randomly": somebody in the sky, and a word
    names.push(isName(s) ? nice(s) : ''); circles.push(circle && short(nice(circle.trim()), 20));
  });
  let m;
  if (parts.filter((s) => / from \S/i.test(s)).length > 1) {
    let list = [];
    for (const s of parts) { const [, name, circle] = /^(.+?) from (?:the |my |our )?(.+)$/i.exec(s) ?? [, s]; list.push(name); if (circle) { add(list.join(', '), circle); list = []; } }
    if (list.length) add(list.join(', '), '');
  } else if (parts.filter((s) => /^[\u4e00-\u9fff]{1,8}的./.test(s)).length > 1) {
    let circle = '';
    for (const s of parts) { m = /^(.{1,8}?)的(.+)$/.exec(s); if (m) circle = m[1]; add(m ? m[2] : s, circle); }
  } else if ((m = new RegExp(`^(.+?),?\\s+(?:(?:is|are|who is|who i know|who we know|i know|i met)\\s+)?(?:from${met ? '' : '|at|in'})\\s+(?:the |my |our )?(.+)$`, 'i').exec(t))) add(m[1], m[2]);
  else if ((m = /^(.{1,8}?)的(.+)$/.exec(t) ?? /^([\u4e00-\u9fff]{0,4}(?:同事|同学|同學|邻居|鄰居))([\u4e00-\u9fff]{2,4})$/.exec(t))) add(m[2], m[1]);
  else if ((m = /^([\u4e00-\u9fff]{2,4})是(?:我的?)?([\u4e00-\u9fff]{2,6})$/.exec(t))) add(m[1], m[2]);
  else add(t, '');
  return names.length && names.every(Boolean) && !circles.some((c) => /今天|昨天|明天/.test(c)) ? { names, circles } : null;
}
/** "Anna and Ben from work" -> names and circles; also "I met Anna", "forget Anna", "ask Anna about her new job" and "clear the note for Anna". */
function understand(text, now = new Date()) {
  const t = tidy(text); let m;
  if ((m = /^(?:please )?(?:clear|remove|delete|erase|forget)(?: the| my| her| his)? (?:(.+)'s )?(?:note|reminder)(?: (?:for|about|of|on|from) (.+))?$/i.exec(t) ?? /^[请請把]?(?:清除|删掉|刪掉|删除|刪除)(.*?)的?(?:提醒|备注|備註)$/.exec(t) ?? /^(?:请|請)?(?:把|将|將)(.*?)的?(?:提醒|备注|備註)(?:清除|删掉|刪掉|删了|刪了|删除|刪除|去掉)[了吧]*$/.exec(t))) {
    const said = m[1] || m[2], found = said ? startsWith(said) : null, noted = people.filter((p) => p.note), who = found ? found.p : !said && noted.length === 1 ? noted[0] : null;
    return found?.many ? { which: found.p } : who ? { note: '', who } : { whose: true };
  }
  if ((m = /^(?:please )?(?:forget|remove|delete)(?: about)? (.+)$/i.exec(t) ?? /^(?:请|請)?(?:忘掉|忘了|忘記|删掉|刪掉|删除|刪除)(.+)$/.exec(t) ?? /^(?:请|請)?(?:把|将|將)(.+?)(?:从.*里|從.*裡)?(?:删掉|刪掉|删了|刪了|删除|刪除|去掉)[了吧]*$/.exec(t))) {
    if (/^(?:it|that|this|about it)$/i.test(m[1])) return {};
    const found = startsWith(m[1]);
    return found && !found.rest.trim() ? (found.many ? { which: found.p } : { forget: found.p.name, who: found.p }) : { forget: nice(m[1].trim()) };
  }
  if ((m = /^(?:ask|remember|remind me to ask)(?: for)? (.+)$/i.exec(t) ?? /^(?:下次)?(?:问问|問問|问|問|记得问|記得問)(.+)$/.exec(t))) {
    const found = startsWith(m[1]), note = found?.rest.replace(/^[\s,:：，]*(?:about |关于|關於)?/i, '').trim();
    if (note) return found.many ? { which: found.p } : { note, who: found.p };
  }
  if (NOT.test(t)) return {};
  const { rest, days } = when(t, now);
  for (const r of MET) { m = r.exec(rest); const got = m && namesOf(cutTail(m[1]), true); if (got) return { ...got, met: days }; }
  const plainly = namesOf(t, false); if (plainly) return { ...plainly, met: -1 };
  const list = TOUCH.test(t) ? named(rest) : [];                             // a sentence about somebody in the sky
  return list.length ? { names: list, circles: list.map(() => ''), met: days } : {};
}
/** In touch, so many days ago. A second hello on the same day changes nothing. */
function met(g, p, days) { const day = daysAgo(g, days); if (!p.last || dayOf(day) > dayOf(p.last)) p.last = day; }
function remember(g, p, said) { p.note = said && noteOf(said); p.noted = +g.now(); }
function change(g, heard) {
  const before = copy(), missing = (b, s) => toSky(g, { big: b, sub: s });
  undo = null;
  if (heard.which) return missing(say(w.which, { n: short(heard.which.name, 14) }), say(w.whichSay, { n: heard.which.name, c: called(heard.which.name).find((p) => p.circle)?.circle }));
  if (heard.whose) return missing(w.whose, w.whoseSay);
  if (heard.note !== undefined) { remember(g, heard.who, heard.note); undo = before; keep(g); return open(g, heard.who, 'note'); }
  if (heard.forget) {
    const p = heard.who;
    if (!p) return missing(say(w.unknown, { n: short(heard.forget, 12) }), w.noNameSay);
    const n = titleOf(p); people = people.filter((o) => o !== p); order = []; undo = before; keep(g);
    return toSky(g, { big: say(w.gone, { n: short(n, 12) }), sub: w.goneSay });
  }
  if (!heard.names) return missing(w.noName, w.noNameSay);
  const picks = heard.names.map((name, i) => { const all = called(name), circle = heard.circles[i]; return { name, circle, p: circle ? all.find((o) => same(o.circle, circle)) ?? all.find((o) => !o.circle) : all[0], many: !circle && all.length > 1 }; });
  const unsure = picks.find((o) => o.many); if (unsure) return change(g, { which: unsure.p });
  let last = null, added = 0, moved = 0;
  for (let { name, circle, p } of picks) {                                   // eslint-disable-line prefer-const
    p ??= people.find((o) => same(o.name, name) && same(o.circle, circle));  // said twice
    if (!p && people.length >= MOST) { if (last) break; return missing(w.full, w.fullSay); }
    if (!p) { p = { name, circle, since: +g.now(), last: null, note: '' }; place(p, people); people.push(p); added++; }
    else if (circle && !p.circle) { p.circle = circle; place(p, people.filter((o) => o !== p)); moved++; }
    if (heard.met >= 0) { met(g, p, heard.met); moved++; }
    last = p;
  }
  order = [];
  if (added || moved) { undo = before; keep(g); }
  if (added > 1 && heard.met < 0) return toSky(g, { big: say(w.news, { n: added }), sub: short(heard.names.join(zh ? '、' : ', '), 60) });
  walking = false; open(g, last, heard.met === 0 ? 'lit' : heard.met > 0 ? 'moved' : added ? 'new' : moved ? 'moved' : '');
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
  const who = people.indexOf(order[at]); calm();
  people = undo; undo = null; order = []; keep(g);
  const p = view === 'star' && people[who];
  if (p) open(g, p); else toSky(g);
}
/** Swipes go round: the sky, then each star, the quietest first, then the sky again. A star that was opened by a word goes straight back to the sky, where the next one is added. */
function move(g, by) {
  calm(); undo = null; fresh = '';
  if (!people.length) { banner = null; phase = 1 - phase; return draw(g); }
  if (view === 'sky') { order = around(g); at = by > 0 ? 0 : order.length - 1; view = 'star'; walking = true; banner = null; return draw(g); }
  if (!walking) return toSky(g);
  at += by;
  if (at < 0 || at >= order.length) toSky(g); else draw(g);
}

// ---- a sentence with the app not open
const AFTER = /\s+(?:again|back|too|as well|at (?:work|school|church)|for (?:lunch|dinner|breakfast|coffee|tea|drinks))$|(?:一面|一次|一下|一起|刚刚?|剛剛?|刚才|剛才)$/i;
const KIN = /^(?:sister|brother|cousin|friend|neighbou?r|colleague|wife|husband|son|daughter|boss|partner|aunt|uncle) (?=\S)/i;
/** Who is meant, and only somebody in the sky: "Anna", "Anna from work", "my sister Lena", 同事的小明, 我妈. The whole text has to be the name. */
function oneOf(s) {
  const own = s.replace(/^(?:my|our)\s+/i, '').replace(/^我们?的?(?=.)/, '');
  for (const t of [s, own, own.replace(KIN, ''), /^[妈媽爸奶爷爺哥姐弟妹]$/.test(own) ? own + own : '']) { const found = t && startsWith(t); if (found && !found.rest.trim()) return found; }
  return null;
}
/** The people of a name gap, "Mum and Dad" too, or null when one of them is not in the sky. */
function allOf(name, now) {
  const t = when(`met ${tidy(name)}`, now).rest.replace(/^met\s*/, '').replace(AFTER, '').trim(), one = oneOf(t);
  const list = one ? [one] : t.split(/\s+and\s+|(?<=[\u4e00-\u9fff])[和跟](?=[\u4e00-\u9fff])/i).map((s) => oneOf(s.trim()));
  return list.every(Boolean) ? list : null;
}
/** Several people in one picture: how long ago it was for each. */
function drawHeard(g, big, list, label) {
  const days = list.map((p) => (p.last ? daysOf(g, p) : -1)), comma = zh ? '，' : ', ', colon = zh ? '：' : ': ';
  const sub = days[0] >= 0 && days.every((n) => n === days[0]) ? touchedOn(days[0]) : list.map((p, i) => `${label(p)}${colon}${days[i] < 0 ? w.notYet : ago(days[i])}`).join(comma);
  sky(g, people, { big: short(big, 30), sub, extra: heard === 'done' ? METEOR : [] });
}
/** The words of this language, and who is in the sky. */
function read(g) {
  zh = g.lang.startsWith('zh'); w = zh ? WORDS.zh : WORDS.en;
  if (g.lang === 'zh-Hant') w = JSON.parse([...JSON.stringify(w)].map((c) => TRAD[c] ?? c).join(''));
  people = g.load('people', []);
}

app({
  start(g) {
    read(g); stirred = +g.now(); heard = ''; view = 'sky'; walking = false; order = []; at = 0; fresh = ''; undo = null; banner = null; busy = false; draw(g);
  },
  /** "I just called Anna": only for somebody who is in the sky. Of two Annas none is touched before it is clear which. */
  said(g, words, found) {
    read(g);
    const list = allOf(found.name.replace(/^with /i, ''), g.now()), unsure = list?.find((o) => o.many)?.p, picks = [...new Set((list ?? []).map((o) => o.p))];
    if (!list) return false;
    heard = found.ask ? 'look' : 'done';
    if (unsure) {
      const all = called(unsure.name), big = say(w.which, { n: short(unsure.name, 14) });
      if (found.ask) return drawHeard(g, big, all, (p) => p.circle || p.name);
      return sky(g, people, { big, sub: say(w.whichHeard, { n: unsure.name, c: all.find((p) => p.circle)?.circle }) });
    }
    if (!found.ask) {
      const before = JSON.stringify(people), { days } = when(tidy(words), g.now());
      for (const p of picks) met(g, p, days);
      if (JSON.stringify(people) !== before) keep(g);
    }
    if (picks.length > 1) return drawHeard(g, picks.map(titleOf).join(zh ? '、' : ', '), picks, titleOf);
    order = picks; at = 0; return drawStar(g);
  },
  async tap(g) {
    if (busy) return;
    stirred = +g.now();
    if (view === 'sky') return hear(g, people.length ? w.hintMore : w.hint, w.wait, (text) => (text ? change(g, understand(text, g.now())) : toSky(g, { big: w.noName, sub: w.noNameSay })), people.length ? w.more : w.speak);
    const p = order[at];
    if (p.last && daysOf(g, p) < 1) {
      return hear(g, say(w.noteHint, { n: short(p.name, 14) }), say(w.noteWait, { n: short(p.name, 12) }), (text) => {
        if (!text) return open(g, p, 'missed');
        undo = copy(); remember(g, p, CLEAR.test(tidy(text)) ? '' : text); keep(g); open(g, p, 'note');
      });
    }
    undo = copy(); met(g, p, 0); keep(g); open(g, p, 'lit');
  },
  up(g) { if (busy) return; stirred = +g.now(); if (undo) takeBack(g); else move(g, -1); },
  down(g) { if (!busy) { stirred = +g.now(); move(g, 1); } },
  tick(g) {
    if (!busy && drawnDay && dayOf(+g.now()) !== drawnDay) { calm(); fresh = ''; undo = null; return draw(g); }   // midnight
    if (view !== 'sky' || busy || banner || !people.length || !quietest(g)) return;
    if (!phase && g.now() - stirred >= 20000) return;                        // left alone: the star rests, until a touch
    if (Math.floor(g.now() / 1000) % 2) return;                             // the twinkle: one picture every two seconds
    phase = 1 - phase; draw(g);
  },
});
