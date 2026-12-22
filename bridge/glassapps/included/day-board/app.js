// Day Board: the to-dos of the day, sorted by itself into now and later. A tap shows the first card alone; done,
// it is stamped and flies off to the pile of the day. A swipe up on the board deals the cards as a stack, to sort them by hand.
// The cards come from the to-do list; without one they are said by voice and kept in the app.
// Own cards that still wait lie under those of the list. What comes from the list is never written down: only a number
// for each card, and where it lies. The line below stays short: CanUEven may put the word Sample before it.
const EN = {
  name: 'Day Board', wait: 'Getting your cards...',
  hello: 'What is on\nyour mind?', helloSay: 'Say a few things to do, with "next" between them.', keysHello: 'Tap: say your tasks', keysReturn: 'Swipe: back', helloWords: 'No cards yet. Tap and say what you want to do.', nothing: 'I heard nothing. Tap to try again.',
  hint: 'Say "next" between them: call Mum, next, buy milk', hintOne: 'Say it again, or say "delete"', heard: 'cards', heardOne: 'card', wrong: 'Is one wrong? Swipe to it and say it again.', keysHeard: 'Tap: my day   Swipe: change one', keysChange: 'Tap: say it again   Swipe: next', over: '{n} did not fit', full: 'That is plenty for one day.',
  clear: 'All clear', clearSay: 'Nothing on your list. Lovely.', keysClear: 'Tap: look again   Swipe: your own',
  trouble: 'Your list did not answer', keysTrouble: 'Tap: try again   Swipe: your own',
  now: 'Now', later: 'Later', no: 'Not today', keysSort: 'Tap: not today   Swipe: now, later', sortWords: 'Card {a} of {b}: {t}',
  board: 'Your day', keysGo: 'Tap: start', keysSortAll: 'Up: sort', keysBack: 'Up: undo', keysAdd: 'Down: add', keysFinish: 'Tap: end',
  hero: 'NOW', stamp: 'DONE', next: 'Then', last: 'The last one', keysNow: 'Tap: done   Up: board   Down: later', asking: 'Ticking it off...', left: 'Still here, as it was', failed: 'Not ticked off. Tap to try again.', only: 'It is the only card left', keysWait: 'One moment',
  ends: 'done', endLine: 'Look at that pile.', endOne: 'And it counts.', endNone: 'A free day', endNoneLine: 'Nothing has to happen today.', rest: '{n} waiting for another day', more: '{n} more on your list', keysEndOwn: 'Tap: add a card', keysEnd: 'Tap: look for new ones',
  today: 'due today', tomorrow: 'due tomorrow', due: 'due {d}', late: 'was due {d}', noCards: 'No cards on your board yet', listed: 'Your to-do list is read when you open it.', months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
};
const ZH = {
  name: '今日卡片', wait: '正在取你的卡片……',
  hello: '今天想做\n什么？', helloSay: '说几件事，中间说“下一个”。', keysHello: '轻点：说出任务', keysReturn: '滑动：返回', helloWords: '还没有卡片。轻点，说出想做的事。', nothing: '没有听到。轻点再试。',
  hint: '中间说“下一个”：给妈妈打电话，下一个，买牛奶', hintOne: '重新说一遍，或者说“删掉”', heard: '张卡片', heardOne: '张卡片', wrong: '不对？滑到那张，重新说。', keysHeard: '轻点：看今天   滑动：改一张', keysChange: '轻点：重新说   滑动：下一张', over: '还有{n}件放不下', full: '一天有这些就够了。',
  clear: '全部完成', clearSay: '清单上没有事了，真好。', keysClear: '轻点：再看一次   滑动：自己说',
  trouble: '清单没有回应', keysTrouble: '轻点：再试一次   滑动：自己说',
  now: '现在', later: '稍后', no: '今天不做', keysSort: '轻点：今天不做   滑动：现在、稍后', sortWords: '第{a}张，共{b}张：{t}',
  board: '你的一天', keysGo: '轻点：开始', keysSortAll: '上滑：整理', keysBack: '上滑：撤回', keysAdd: '下滑：添加', keysFinish: '轻点：结束',
  hero: '现在', stamp: '完成', next: '接着', last: '最后一张', keysNow: '轻点：完成   上滑：总览   下滑：稍后', asking: '正在勾掉……', left: '还在这里，没有改动', failed: '没有勾掉。轻点再试。', only: '只剩这一张了', keysWait: '请稍等',
  ends: '张完成', endLine: '看看这一叠。', endOne: '一张也算数。', endNone: '自由的一天', endNoneLine: '今天没有非做不可的事。', rest: '{n}张留到以后', more: '清单上还有{n}件', keysEndOwn: '轻点：添加卡片', keysEnd: '轻点：看看有没有新的',
  today: '今天到期', tomorrow: '明天到期', due: '{d}到期', late: '原定{d}', noCards: '板上还没有卡片', listed: '打开时才会读你的清单。',
};
const HANT = {
  ...ZH, hello: '今天想做\n什麼？', helloSay: '說幾件事，中間說「下一個」。', keysHello: '輕點：說出任務', keysReturn: '滑動：返回', helloWords: '還沒有卡片。輕點，說出想做的事。', nothing: '沒有聽到。輕點再試。',
  hint: '中間說「下一個」：給媽媽打電話，下一個，買牛奶', hintOne: '重新說一遍，或者說「刪掉」', heard: '張卡片', heardOne: '張卡片', wrong: '不對？滑到那張，重新說。', keysHeard: '輕點：看今天   滑動：改一張', keysChange: '輕點：重新說   滑動：下一張', over: '還有{n}件放不下', full: '一天有這些就夠了。', clearSay: '清單上沒有事了，真好。', keysClear: '輕點：再看一次   滑動：自己說', trouble: '清單沒有回應', keysTrouble: '輕點：再試一次   滑動：自己說',
  now: '現在', later: '稍後', no: '今天不做', keysSort: '輕點：今天不做   滑動：現在、稍後', sortWords: '第{a}張，共{b}張：{t}', keysGo: '輕點：開始', keysAdd: '下滑：新增', keysFinish: '輕點：結束',
  hero: '現在', next: '接著', last: '最後一張', keysNow: '輕點：完成   上滑：總覽   下滑：稍後', asking: '正在勾掉……', left: '還在這裡，沒有改動', failed: '沒有勾掉。輕點再試。', only: '只剩這一張了', keysWait: '請稍等',
  ends: '張完成', endLine: '看看這一疊。', endOne: '一張也算數。', endNoneLine: '今天沒有非做不可的事。', rest: '{n}張留到以後', more: '清單上還有{n}件', keysEndOwn: '輕點：新增卡片', keysEnd: '輕點：看看有沒有新的', today: '今天到期', tomorrow: '明天到期', due: '{d}到期', noCards: '板上還沒有卡片', listed: '打開時才會讀你的清單。',
};
const MOST = 12, FIRST = 3, STEP = 350;
/** The words of a screen, for glasses that take no pictures: lines of 44 letters, seven at most. */
const inLines = (words) => {
  const room = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0), out = [];
  for (const line of words.split('\n')) { out.push(''); for (const part of line.match(/[^\s\u2e80-\uffef]{1,40}\s*|./gu) ?? []) { if (room((out.at(-1) + part).trimEnd()) > 44) out.push(''); out[out.length - 1] += part; } }
  const kept = out.map((l) => l.trim()).filter(Boolean); if (kept.length > 7) kept.splice(6, kept.length, '...');
  return kept.join('\n');
};
let w, zh, screen = 'wait', own = false, more = 0, cards = [], past = [], busy = false, stamping = false, note = '', message = '', day = '', film = 0, heard = [], at = -1, waits = [], stack = [];
// a card: { id, text, due, mine: said here, pile: '' | 'now' | 'later' | 'no' | 'done' }; own: there is no list, only cards said here;
// stack: the ids still to be sorted by hand, each lying where it was until then; past: what a swipe up on the board takes back; heard: the ids of the cards just said, at: the one to change;
// waits: numbers of the to-dos of the list beyond the twelve, so that they are not taken for new ones

const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const pile = (name) => cards.filter((c) => c.pile === name);
const queue = () => [...pile('now'), ...pile('later')];
const two = (n) => String(n).padStart(2, '0');
const dayText = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** A number for an id of the to-do list, so that nothing of the list itself is kept. */
function mark(text) { let a = 7, b = 52711; for (const c of String(text)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761) ^ (a >>> 13); b = Math.imul(b ^ n, 1597334677) ^ (b >>> 15); } return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`; }
function dueText(g, due) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due ?? '')) return '';
  const now = g.now(), next = new Date(now); next.setDate(next.getDate() + 1);
  if (due === dayText(now)) return w.today;
  if (due === dayText(next)) return w.tomorrow;
  const [, m, d] = due.split('-').map(Number);
  return say(due < day ? w.late : w.due, { d: zh ? `${m}月${d}日` : `${d} ${w.months[m - 1]}` });
}

// ---- keeping: own cards with their words, cards of the list only as numbers
// What was kept is looked at where it is read: what is sound stays, the rest is left out.
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d), listOf = (v) => (Array.isArray(v) ? v : []), PILES = ['', 'now', 'later', 'no', 'done'];
const weekOf = (g) => Object.fromEntries(Object.entries({ ...g.load('week', {}) }).filter(([k, n]) => /^\d{4}-\d{2}-\d{2} (own|list)$/.test(k) && Number.isInteger(n) && n >= 0));
function pilesOf(g) {
  const k = g.load('piles', null);
  return k && { day: isDay(k.day) ? k.day : '', at: listOf(k.at).filter((p) => typeof p?.[0] === 'string' && PILES.includes(p[1])), waits: listOf(k.waits).filter((x) => typeof x === 'string'), done: Number.isInteger(k.done) && k.done > 0 ? k.done : 0 };
}
function keep(g) {
  const mine = cards.filter((c) => c.mine), done = (list) => list.filter((c) => c.pile === 'done').length, week = weekOf(g);      // how many were done on each of the last seven days
  week[`${day} own`] = done(mine); if (!own) week[`${day} list`] = done(cards) - done(mine);
  g.save('week', Object.fromEntries(Object.entries(week).sort().slice(-14)));
  g.save('own', { day, cards: mine.map(({ id, text, pile: p }) => ({ id, text, pile: p })) });
  if (!own) g.save('piles', { day, at: cards.filter((c) => !c.mine && c.pile !== 'done').map((c) => [mark(c.id), c.pile]), waits, done: done(cards) - done(mine) });
}
/** The cards said here; on a new day the finished ones are gone, and "not today" is over. */
function ownCards(g) {
  const kept = g.load('own', null), old = isDay(kept?.day) && kept.day !== day; // a day that cannot be read takes nothing away
  return listOf(kept?.cards).map((c, i) => ({ ...c, id: typeof c?.id === 'string' && c.id ? c.id : `kept ${i}`, due: '', mine: true, pile: PILES.includes(c?.pile) && !(old && c.pile === 'no') ? c.pile : '' }))
    .filter((c) => typeof c.text === 'string' && c.text.trim() && !(old && c.pile === 'done'));
}
function openOwn(g) { own = true; more = 0; past = []; cards = ownCards(g); deal(g.load('own', null)?.day !== day); keep(g); settle(); }
/** Which screen fits the cards. */
function settle() { screen = queue().length ? 'board' : cards.length || more ? 'end' : own ? 'hello' : 'clear'; }

const pressing = (c) => /^\d{4}-\d{2}-\d{2}$/.test(c.due) && c.due <= day;                // late, or due today
/** Puts the cards without a place where they belong: what presses into Now, then others until three lie there, the rest into Later. */
function deal(newDay) {
  const open = cards.filter((c) => !c.pile); let room_ = FIRST - pile('now').length - open.filter(pressing).length;
  for (const c of open) c.pile = pressing(c) || room_-- > 0 ? 'now' : 'later';
  if (newDay && !pile('now').length) for (const c of pile('later').slice(0, FIRST)) c.pile = 'now';      // a new day does not begin with nothing
}
/** The cards of the day. Before the cut to twelve: what presses, then what lay in Now or Later the day before, then what has a day, then the rest.
 * During the day only something new on the list comes in by itself; what waited beyond the twelve comes with the wearer's tap (more_). */
async function look(g, more_ = false) {
  busy = true; day = dayText(g.now()); screen = 'wait'; note = ''; past = []; stack = []; draw(g);
  try {
    const answer = await g.use('todos', 'todos', {});
    if (!Array.isArray(answer?.todos)) throw new Error('');
    const kept = pilesOf(g), same = kept?.day === day ? kept : null, at = new Map((kept?.at ?? []).filter(([, p]) => same || p !== 'no')), order = [...at.keys()], waited = new Set(same?.waits ?? []), date = (t) => (/^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : '9999');
    const all = answer.todos.filter((t) => t && !t.done && clean(t.text ?? t.title)).map((t) => ({ id: String(t.id), text: clean(t.text ?? t.title), due: String(t.due ?? '') }));
    if (!same) for (const c of all) if (pressing(c) && c.due > (kept?.day ?? '')) at.delete(mark(c.id));      // its day has come since: no longer Later
    const known = all.filter((c) => at.has(mark(c.id))).sort((a, b) => order.indexOf(mark(a.id)) - order.indexOf(mark(b.id)));
    const fresh = all.filter((c) => !at.has(mark(c.id))).sort((a, b) => date(a).localeCompare(date(b))), may = fresh.filter((c) => !same || more_ || (waited.size < 400 && !waited.has(mark(c.id))));
    const urgent = same ? [] : fresh.filter(pressing), lay = same ? known : known.slice(0, Math.max(0, MOST - urgent.length));
    const dealt = may.slice(0, Math.max(0, MOST - lay.filter((c) => at.get(mark(c.id)) !== 'no').length)), rest = [...known, ...fresh].filter((c) => !lay.includes(c) && !dealt.includes(c));
    own = false; more = rest.length; waits = rest.slice(0, 400).map((c) => mark(c.id));
    cards = [...urgent.filter((c) => dealt.includes(c)), ...lay, ...dealt.filter((c) => !urgent.includes(c))].map((c) => ({ ...c, pile: at.get(mark(c.id)) || '' }));
    for (let i = 0; i < Math.min(60, same?.done ?? 0); i++) cards.push({ id: `done ${i}`, text: '', due: '', pile: 'done' });
    if (!all.length && !same?.done && ownCards(g).some((c) => c.pile !== 'done')) openOwn(g); else { cards.push(...ownCards(g)); deal(!same); keep(g); settle(); }
  } catch (error) {
    if (error.code === 'not-connected' || error.code === 'said-no') openOwn(g); else { screen = 'trouble'; message = clean(error.message); }
  } finally { busy = false; }
  draw(g);
}

// ---- drawing
const text = (words, x, y, size, more_) => ({ text: words, at: [x, y], size, ...more_ });
/** A card around 0,0: an outline, since filled areas are bright on the glasses. */
const card = (wide, high, line, fill = 0, inside = []) => [{ box: [-wide / 2, -high / 2, wide, high], round: Math.min(16, high / 5), fill: 0 }, { box: [-wide / 2, -high / 2, wide, high], round: Math.min(16, high / 5), fill, line, width: line > 9 ? 3 : 2 }, ...inside];
/** About how wide words are, in letters as high as they are wide. */
const broad = (v) => [...v].reduce((n, c) => n + (c > '\u2e7f' ? 1 : /[ilj.,:;'!|]/.test(c) ? 0.34 : /[mwMW@]/.test(c) ? 0.95 : /[A-Z]/.test(c) ? 0.72 : /[frt \-]/.test(c) ? 0.44 : 0.62), 0);
/** The same words, cut inside a word where the room ends. */
function cut(t, size, room) { if (broad(t) * size <= room) return t; const out = [...t]; while (out.length > 1 && (broad(out.join('')) + 1) * size > room) out.pop(); return `${out.join('').trim()}…`; }
/** Words in lines of a width; a word longer than a line is broken with a hyphen, never squeezed. */
function broken(t, size, room) {
  const out = [''], fits = (v) => broad(v.trimEnd()) * size <= room;
  for (let piece of t.match(/[\u2e80-\uffef][，。、！？：；）」”]*|\s+|[^\s\u2e80-\uffef]+/g) ?? []) {
    if (fits(out.at(-1) + piece)) { out[out.length - 1] += piece; continue; }
    while (!fits(piece)) { const part = [...piece]; while (part.length > 2 && !fits(`${part.join('')}-`)) part.pop(); if (out.at(-1).trim()) out.push(''); out[out.length - 1] = `${part.join('')}-`; piece = piece.slice(part.join('').length); }
    if (out.at(-1).trim()) out.push('');
    out[out.length - 1] = piece.trimStart();
  }
  return out.map((l) => l.trim()).filter(Boolean);
}
/** Words on a card from x on: the first of the sizes [how high, most lines] in which all of them fit. */
function words(t, x, y, room, sizes, more_) {
  const long = (size) => t.split(/[\s\u2e80-\uffef]+/).some((v) => broad(v) * size > room), last = sizes.at(-1);
  const [size, most] = sizes.find(([v, n]) => broken(t, v, room).length <= n && !long(v)) ?? sizes.find(([v, n]) => broken(t, v, room).length <= n) ?? last;
  const all = broken(t, size, room), shown = all.slice(0, most); if (all.length > most) shown[most - 1] = cut(`${shown[most - 1]} ${all[most]}`, size, room);
  return shown.map((l, i) => text(l, x, y + (i - (shown.length - 1) / 2) * size * 1.2, size, { bold: true, room: room + 12, ...more_ }));
}
// A small picture for each task, found by its words, on a square of 24 x 24; a box to tick when nothing fits.
const PICTURES = {
  tooth: [{ area: [4.5, 7, 8, 3.8, 12, 5.2, 16, 3.8, 19.5, 7, 18.8, 12, 17, 15, 16, 20.5, 13.8, 19, 12, 14.5, 10.2, 19, 8, 20.5, 7, 15, 5.2, 12], smooth: true, line: 15 }],
  phone: [{ box: [6.5, 2.5, 11, 19], round: 2.5, line: 15 }, { path: [10.5, 18.3, 13.5, 18.3], line: 15 }],
  basket: [{ path: [2.5, 4.5, 5.5, 4.5, 8, 15.5, 18.5, 15.5, 21, 8, 6.4, 8], line: 15 }, { circle: [9.5, 19.5, 1.4], fill: 15 }, { circle: [17, 19.5, 1.4], fill: 15 }],
  plant: [{ area: [7, 15, 17, 15, 15.5, 21.5, 8.5, 21.5], line: 15 }, { path: [12, 15, 12, 8.5], line: 15 }, { area: [12, 11.5, 5.5, 10, 4, 4.5, 9.5, 5.5], smooth: true, line: 15 }, { area: [12, 9, 13.5, 3.5, 19.5, 2.5, 18, 8], smooth: true, line: 15 }],
  mail: [{ box: [2.5, 5, 19, 14], round: 2, line: 15 }, { path: [3.2, 6.5, 12, 13.5, 20.8, 6.5], line: 15 }],
  page: [{ path: [14.5, 2.5, 5, 2.5, 5, 21.5, 19, 21.5, 19, 7, 14.5, 2.5, 14.5, 7, 19, 7], line: 15 }, { path: [8.5, 12, 15.5, 12], line: 15 }, { path: [8.5, 16.5, 15.5, 16.5], line: 15 }],
  car: [{ path: [5, 17, 2.5, 17, 2.5, 12, 5.5, 11, 8, 6.5, 15.5, 6.5, 18.5, 11, 21.5, 12, 21.5, 17, 19, 17], line: 15 }, { path: [9.4, 17, 14.6, 17], line: 15 }, { path: [5.5, 11, 18.5, 11], line: 15 }, { circle: [7.2, 17.5, 2.2], line: 15 }, { circle: [16.8, 17.5, 2.2], line: 15 }],
  bin: [{ path: [4, 6.5, 20, 6.5], line: 15 }, { path: [9, 6, 9.5, 3.5, 14.5, 3.5, 15, 6], line: 15 }, { path: [6, 6.5, 7, 21, 17, 21, 18, 6.5], line: 15 }, { path: [10, 11, 10.3, 17], line: 15 }, { path: [14, 11, 13.7, 17], line: 15 }],
  box: [{ box: [4, 4, 16, 16], round: 3.5, line: 15 }],
};
const MEANS = [
  ['tooth', /dentist|teeth|tooth|牙/i], ['plant', /\bplants?\b|garden|flower|浇|澆|花|植物/i], ['gift', /gift|present\b|birthday|礼物|禮物|生日/i], ['mail', /\bsend|e-?mail|\bmail|\bpost\b|letter|answer|reply|parcel|发|發|寄|邮|郵|回信/i],
  ['phone', /\bcall|phone|\bring\b|电话|電話|打给|打給/i], ['basket', /\bbuy|shop|grocer|milk|bread|order\b|pick up|买|買|购|購/i], ['bin', /\bbins?\b|trash|rubbish|garbage|垃圾/i], ['car', /\bcar\b|drive|garage|fuel|车|車/i],
  ['cup', /coffee|\btea\b|breakfast|lunch|dinner|咖啡|茶|饭|飯/i], ['people', /\bmeet|team|visit|friend|开会|開會|见面|見面/i], ['page', /report|write|read|book for|form\b|tax|insurance|\bbill|invoice|sign|contract|slides|plan|passport|library|报告|報告|写|寫|书|書|税|稅/i],
  ['music', /music|guitar|piano|琴|音乐|音樂/i],
  ['home', /clean|tidy|laundry|wash|vacuum|dishes|kitchen|room|house|home|打扫|打掃|洗|家/i], ['drop', /\bwater/i], ['calendar', /\bbook\b|appointment|reserve|预约|預約|预订|預訂/i],
];
const STRONG = MEANS.length - 3;                                                         // the word that comes first decides; the last three count only when nothing else fits
/** The picture of a task, as wide as `size`, with its middle at x, y. */
function picture(t, x, y, size, light = 15) {
  let name = 'box', first = Infinity; const k = size / 24;
  MEANS.forEach(([n, r], i) => { const at = t.search(r) + (i < STRONG ? 0 : 1000); if (at >= (i < STRONG ? 0 : 1000) && at < first) { name = n; first = at; } });
  if (!PICTURES[name]) return { icon: name, at: [x, y], size, light, width: Math.max(2, size / 17) };
  return { group: [{ group: PICTURES[name].map((p) => ({ ...p, ...(p.fill ? { fill: light } : { line: light }), width: Math.max(1.4, 2 / k) })), at: [-12, -12] }], at: [x, y], scale: k };
}
const stamp = (light = 15, scale = 1) => ({ group: [{ circle: [0, 0, 52], fill: 0, line: light, width: 6 }, { circle: [0, 0, 41], line: light, width: 2 }, { icon: 'check', at: [0, -8], size: 44, light, width: 6 }, text(w.stamp, 0, 23, 18, { bold: true, align: 'center', light })], at: [0, 0], turn: -14, scale });
const RAYS = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6 + 0.2, [x, y] = [Math.sin(a), Math.cos(a)]; return { path: [x * 72, y * 72, x * (i % 2 ? 80 : 88), y * (i % 2 ? 80 : 88)], line: 12, width: 4 }; }).filter((ray) => ray.path[2] < 60);

/** The three places at the right, where a swipe up, a tap and a swipe down put a card. */
function places(hot) {
  const out = [];
  [['now', w.now, 'up', 66], ['no', w.no, 'moon', 137], ['later', w.later, 'down', 208]].forEach(([name, label, icon, y]) => {
    const n = pile(name).filter((c) => !stack.includes(c.id)).length, on = hot === name;
    if (on) out.push({ box: [388, y - 32, 176, 64], round: 14, line: 9, width: 2 });
    out.push({ icon, at: [408, y], size: 26, light: on ? 15 : 10 }, text(label, 430, y - (n ? 12 : 0), 22, { light: on || name === 'now' ? 15 : 10, room: 134 }));
    for (let i = 0; i < Math.min(n, 9); i++) out.push({ box: [431 + i * 13, y + 8, 18, 13], round: 3, fill: 0 }, { box: [431 + i * 13, y + 8, 18, 13], round: 3, fill: 2, line: i === n - 1 ? 15 : 8, width: 1.5 });
  });
  return out;
}
/** The stack to sort; with `flying` the card that was just put away is on its way. */
function sortScreen(g, flying) {
  const open = stack.map((id) => cards.find((c) => c.id === id)), first = open[0], n = cards.filter((c) => c.pile !== 'done').length, shapes = [], due = first && dueText(g, first.due), CARD = [[34, 2], [28, 3], [24, 4]];
  if (!first) return boardScreen(g);
  const roomy = CARD.some(([v, n]) => broken(first.text, v, 172).length <= n && !/-$/m.test(broken(first.text, v, 172).slice(0, -1).join('\n')));      // a long one gets the whole card, without a picture
  for (let i = Math.min(3, open.length - 1); i > 0; i--) shapes.push({ group: card(300, 158, 7 - i), at: [190 + i * 7, 128 + i * 9], turn: i * 2.2 });
  shapes.push({ group: card(300, 158, 15, 0, [text(`${n - open.length + 1} / ${n}`, -134, -58, 18, { light: 8 }), ...(due ? [text(due, 134, -58, 18, { align: 'right', light: 11, room: 180 })] : []), ...(roomy ? [picture(first.text, -91, 14, 72), ...words(first.text, -36, 14, 172, CARD)] : words(first.text, -134, 15, 268, [[24, 4], [21, 4], [19, 5]]))]), at: [190, 122] });
  if (more) shapes.push(text(say(w.more, { n: more }), 40, 20, 18, { light: 9, room: 300 }));
  shapes.push(...places(flying?.pile));
  if (flying) { const y = { now: 70, no: 137, later: 202 }[flying.pile]; shapes.push({ group: card(300, 158, 13, 0, [picture(flying.text, 0, 0, 104)]), at: [358, y], turn: { now: -14, no: 6, later: 16 }[flying.pile], scale: 0.42 }); }
  return { shapes, bottom: w.keysSort, words: say(w.sortWords, { a: n - open.length + 1, b: n, t: first.text }) + (due ? `, ${due}` : '') };
}
/** All cards in three columns: what the app opens on. */
function boardScreen() {
  const next = queue()[0];
  const shapes = [text(w.board, 18, 24, 24, { bold: true }), ...(more ? [text(say(w.more, { n: more }), 150, 25, 18, { light: 9, room: 300 })] : [])], columns = [['now', w.now, 15], ['later', w.later, 10], ['no', w.no, 7]];
  const most = Math.max(...columns.map(([name]) => pile(name).length)), tall = most < 3, high = tall ? 68 : 46;      // few cards may be large
  columns.forEach(([name, label, light], i) => {
    const x = 18 + i * 184, list = pile(name), shown = list.slice(0, 3), more_ = Math.min(2, list.length - shown.length);
    shapes.push(text(label, x + 4, 62, 20, { light: Math.max(9, light), room: 120 }), text(String(list.length), x + 166, 62, 20, { light: Math.max(9, light), align: 'right', bold: true }), { path: [x, 80, x + 172, 80], line: Math.max(3, light - 4) });
    shown.forEach((c, k) => { const hot = c === next; shapes.push({ box: [x, 90 + k * (high + 6), 172, high], round: 10, fill: hot ? 1 : 0, line: hot ? 15 : Math.max(4, light - 5) }, picture(c.text, x + 22, 90 + high / 2 + k * (high + 6), tall ? 26 : 20, hot ? 15 : Math.max(8, light - 3)), ...words(c.text, x + 42, 91 + high / 2 + k * (high + 6), 136, [[18, 2]], { bold: false, room: 128, light: hot ? 15 : Math.max(9, light - 2) })); });
    for (let k = 1; k <= more_; k++) shapes.push({ path: [x + 6 + k * 5, 240 + k * 5, x + 166 - k * 5, 240 + k * 5], line: 8 - k * 2 });   // the edges of the cards below
    if (!list.length) shapes.push({ box: [x, 90, 172, high], round: 10, line: 3, dash: [5, 7] });
  });
  if (pile('done').length) shapes.push({ icon: 'check', at: [520, 24], size: 24 }, text(String(pile('done').length), 538, 24, 22, { bold: true }));
  return { shapes, bottom: [queue().length ? w.keysGo : w.keysFinish, past.length ? w.keysBack : w.keysSortAll, w.keysAdd].filter(Boolean).join('   '), words: columns.map(([name, label]) => `${label}: ${pile(name).map((c) => c.text).join(', ') || '-'}`).join('\n') + (more ? `\n${say(w.more, { n: more })}` : '') };
}
/** The small row under the card for now: stamped ones, this one, the ones to come. */
function row() {
  const done = pile('done').length, all = done + queue().length, step = Math.min(30, 500 / all), wide = Math.min(20, Math.max(3, step - 4)), from = 288 - ((all - 1) * step) / 2, out = [];
  for (let i = 0; i < all; i++) { const x = from + i * step; out.push({ box: [x - wide / 2, 233, wide, 14], round: 3, fill: i < done ? 4 : i === done ? 15 : 0, line: i < done ? 10 : i === done ? 15 : 6, width: 1.5 }); }
  return out;
}
/** The one card. part: '' as it is, 'wait' the stamp above it, 'stamp' stamped, 'fly' the stamped card on its way with the next below. */
function nowScreen(g, part = '', gone = null) {
  const list = queue(), first = part === 'stamp' ? gone : list[0], after = part === 'stamp' ? list[0] : list[1], shapes = [];
  if (!first) return endScreen(g, gone);
  if (after) shapes.push({ group: card(456, 172, 5), at: [296, 124], turn: 2.4 });
  const due = dueText(g, first.due), foot = note || (after ? cut(`${w.next}: ${after.text}`, 20, 284) : w.last);
  const inside = [...(part && part !== 'fly' ? [] : [text(w.hero, -210, -66, 20, { bold: true, light: 15 })]), ...(due ? [text(due, 210, -66, 19, { align: 'right', light: 10 })] : []), ...words(first.text, -74, -2, 284, [[40, 2], [34, 2], [28, 3], [21, 4], [18, 5]]), text(foot, note ? -74 : 210, 68, 20, { align: note ? 'left' : 'right', light: note ? 13 : 8, room: 284 })];
  // the stamp comes down on the picture, never on the words
  if (part === 'stamp') inside.push({ group: [...RAYS, stamp(15, 1.15)], at: [-146, 10] });
  else inside.push({ circle: [-146, 10, 55], line: 4, width: 2 }, picture(first.text, -146, 10, 74, part === 'wait' ? 4 : 15));
  if (part === 'wait') inside.push({ group: [stamp(11, 1.3)], at: [-150, -10] });
  shapes.push({ group: card(464, 180, 15, 0, inside), at: [288, 122] }, ...row());
  if (part === 'fly' && gone) shapes.push({ group: card(300, 116, 13, 0, [{ group: [stamp(15, 0.85)], at: [-88, 0] }, picture(gone.text, 60, 0, 84)]), at: [482, 46], turn: 17, scale: 0.6 });
  return { shapes, bottom: part ? w.keysWait : w.keysNow, words: `${part === 'wait' ? w.asking : `${w.hero}: ${first.text}`}\n${part === 'wait' ? first.text : foot}` };
}
/** The piles of the last seven days, today at the right. */
function weekRow(g, x) {
  const week = weekOf(g), out = [];
  for (let i = 0; i < 7; i++) {
    const d = g.now(); d.setDate(d.getDate() - 6 + i); const at = dayText(d), n = Math.min(5, (week[`${at} own`] ?? 0) + (week[`${at} list`] ?? 0)), light = i === 6 ? 15 : 8;
    for (let k = 0; k < n; k++) out.push({ box: [x + i * 34, 217 - k * 7, 22, 4], round: 2, fill: light });
    if (!n) out.push({ box: [x + i * 34, 219, 22, 2], round: 1, fill: 4 });
    out.push(text(d.toLocaleDateString(zh ? 'zh-CN' : 'en-GB', { weekday: 'narrow' }), x + i * 34 + 11, 240, 18, { align: 'center', light }));
  }
  return out;
}
/** The pile of the day. */
function endScreen(g, flying) {
  const done = pile('done'), n = done.length, wait = pile('no').length + queue().length, shapes = [];
  const lie = [[150, 178, -9], [170, 158, 7], [146, 138, -4], [168, 118, 10], [152, 100, -7], [164, 82, 4]], top = Math.min(n, 6);
  shapes.push({ path: [40, 236, 284, 236], line: 4 });
  for (let i = 0; i < top; i++) {
    const c = done[n - top + i], up = flying && i === top - 1, [x, y, t] = lie[i];
    shapes.push({ group: card(196, 84, 7 + Math.round((i / top) * 8), 0, [...(c.text && i === top - 1 ? [picture(c.text, -62, 0, 48), ...words(c.text, -26, 0, 90, [[18, 2]], { bold: false, room: 80 })] : []), ...(i === top - 1 ? [{ icon: 'check', at: [70, 0], size: 36, width: 5 }] : [])]), at: [x, y - (up ? 40 : 0)], turn: up ? t + 14 : t });
  }
  if (!n) shapes.push({ icon: 'sun', at: [160, 134], size: 170, width: 5 });
  const x = 326, few = !n, lines = [...(wait ? [say(w.rest, { n: wait })] : []), ...(more ? [say(w.more, { n: more })] : [])];
  if (n) shapes.push(text(String(n), x - 4, 72, 92, { bold: true }), text(w.ends, x + (n > 9 ? 122 : 66), 92, 26, { light: 11, room: n > 9 ? 116 : 172 }), text(n > 1 ? w.endLine : w.endOne, x, 134, 23, { room: 240 }), ...(few ? [] : weekRow(g, x)));
  else shapes.push(text(w.endNone, x, 100, 38, { bold: true, room: 246, lines: 2 }), text(w.endNoneLine, x, 158, 21, { light: 11, room: 240, lines: 2 }));
  (few ? lines : [lines.join(', ')]).forEach((l, i) => shapes.push(text(l, x, (n ? 164 : 206) + i * 28, 19, { light: 8, room: 240 })));
  return { shapes, bottom: [own ? w.keysEndOwn : w.keysEnd, past.length ? w.keysBack : ''].filter(Boolean).join('   '), words: `${n ? `${n} ${w.ends}. ${n > 1 ? w.endLine : w.endOne}` : `${w.endNone}. ${w.endNoneLine}`}\n${lines.join(', ')}` };
}
function helloScreen(g) {
  const shapes = [], fan = [[-22, 92, 146], [-7, 132, 126], [9, 178, 128]];
  fan.forEach(([t, x, y], i) => shapes.push({ group: card(118, 152, 6 + i * 4, 0, i < 2 ? [{ path: [-36, -44, 20, -44], line: 5 + i * 2, width: 4 }, { path: [-36, -26, 34, -26], line: 5 + i * 2, width: 4 }] : [{ icon: 'speech', at: [0, -2], size: 66, width: 4 }]), at: [x, y], turn: t }));
  w.hello.split('\n').forEach((l, i) => shapes.push(text(l, 296, 62 + i * 44, 38, { bold: true, room: 268 })));
  shapes.push(text(note || w.helloSay, 296, 178, 21, { light: note ? 14 : 10, room: 262, lines: 3 }));
  return { shapes, bottom: cards.length ? `${w.keysHello}   ${w.keysReturn}` : w.keysHello, words: note || (cards.length ? w.helloSay : w.helloWords) };
}
/** A large picture at the left, a line and some words at the right. */
const plain = (icon, title, line, bottom) => ({ shapes: [{ circle: [140, 128, 88], line: 4 }, { icon, at: [140, 128], size: 108, width: 5 }, text(title, 262, 92, 32, { bold: true, room: 300, lines: 2 }), text(line, 262, 166, 21, { light: 10, room: 296, lines: 3 })], bottom, words: `${title}\n${line}` });
function waitScreen() {
  const shapes = [-16, -5, 6, 17].map((t, i) => ({ group: card(150, 104, 4 + i * 3, 0, i === 3 ? [{ icon: 'check', at: [0, 0], size: 52, width: 5 }] : []), at: [236 + i * 34, 112 + Math.abs(i - 1.5) * 5], turn: t }));
  return { shapes: [...shapes, text(w.wait, 288, 218, 22, { align: 'center', light: 10 })], bottom: '', words: w.wait };
}
function put(g, picture) { g.draw({ ...picture, bottom: picture.bottom || undefined, words: inLines(picture.words) }); }
function draw(g) {
  film++; stamping = false;
  put(g, { wait: waitScreen, hello: helloScreen, heard: heardScreen, sort: sortScreen, board: boardScreen, now: nowScreen, end: endScreen, clear: () => plain('sun', w.clear, w.clearSay, w.keysClear), trouble: () => plain('cloud', w.trouble, message, w.keysTrouble) }[screen](g));
}
/** A few pictures one after the other, ending with the screen as it is. Any touch or new screen stops them. */
function play(g, pictures) {
  film++; const mine = film; put(g, pictures[0]());
  pictures.slice(1).forEach((p, i) => setTimeout(() => { if (film === mine) put(g, p()); }, STEP * 2 * (i + 1)));
  setTimeout(() => { if (film === mine) draw(g); }, STEP * 2 * pictures.length);
}

// ---- touches
function sort(g, to) {
  const c = cards.find((x) => x.id === stack[0]); past.push({ id: c.id, was: c.pile, at: cards.indexOf(c), sorted: true }); stack.shift();
  c.pile = to; cards = cards.filter((x) => x !== c);                                      // each pile stays in the order it was made, before what is not yet sorted
  const next = cards.findIndex((x) => stack.includes(x.id)); cards.splice(next < 0 ? cards.length : next, 0, c); keep(g);
  if (stack.length) play(g, [() => sortScreen(g, c)]); else { screen = 'board'; draw(g); }
}
function back(g) {
  const last = past.pop(), c = last && cards.find((x) => x.id === last.id);
  if (c) { c.pile = last.was; cards = cards.filter((x) => x !== c); cards.splice(last.at, 0, c); if (last.sorted) stack.unshift(c.id); screen = last.sorted ? 'sort' : 'now'; keep(g); }
  note = ''; draw(g);
}
async function done(g) {
  const c = queue()[0], from = cards.indexOf(c), was = c.pile; note = '';
  if (!c.mine) {
    busy = true; film++; put(g, nowScreen(g, 'wait'));                                    // the glasses now ask for a yes themselves
    try { await g.use('todos', 'finish_todo', { id: c.id }); past = []; }                 // a tick on the list itself is not taken back from here
    catch (error) { note = error.code === 'said-no' ? w.left : w.failed; return draw(g); } finally { busy = false; }
  } else past.push({ id: c.id, was, at: from });
  c.pile = 'done'; cards = [...cards.filter((x) => x !== c), c]; keep(g);
  if (!queue().length) screen = 'end';
  stamping = true;                                                                        // a second tap now hurries the picture, not the next card
  play(g, [() => nowScreen(g, 'stamp', c), () => (screen === 'end' ? endScreen(g, c) : nowScreen(g, 'fly', c))]);
}
function putOff(g) {
  const list = queue(), c = list[0];
  if (list.length < 2) { note = w.only; return draw(g); }
  past.push({ id: c.id, was: c.pile, at: cards.indexOf(c) }); note = '';
  c.pile = 'later'; cards = [...cards.filter((x) => x !== c), c]; keep(g); draw(g);
}
// ---- hearing. Speech recognition often leaves the commas out, so words can stand between two things as well.
const PART = '|', DAYS = 'mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun';
const NEXT = new RegExp(`(?<!\\b(?:the|my|our|your|his|their|what's)\\s)\\b(?:and\\s+)?next\\b(?!\\s+(?:steps?|week(?:end)?|month|year|quarter|time|day|morning|spring|summer|autumn|fall|winter|door|to|version|meeting|few|(?:${DAYS})(?:day)?|january|february|march|april|june|july|august|september|october|november|december)\\b)`, 'gi');
const DO = 'call|phone|ring|text|email|mail|buy|get|pick|send|book|water|write|read|pay|order|clean|tidy|wash|cook|bake|fix|repair|finish|start|prepare|plan|print|post|return|bring|take|feed|walk|visit|meet|ask|tell|answer|reply|check|cancel|renew|sign|do|make|put|empty|vacuum|iron|mow|schedule|update|review|practi[cs]e';
const FOOD = 'milk|bread|eggs|butter|cheese|coffee|fruit|apples|bananas|groceries|tomatoes|potatoes|onions|rice|pasta|juice|wine|beer|toilet paper|soap|batteries|stamps';
const FILLER = /^(?:(?:and|then|also|please|so|um+|uh+|first(?= (?:of all )?(?:i|call|buy|send|book)\b)|(?:i|we)(?: also| still| really)? (?:need|have|want|ought) to|(?:i|we)(?:'ve| have) got to|(?:i|we) (?:must|should)|(?:don't forget|remember) to|my tasks are)\b|首先|最后(?!一|的)|最後(?!一|的)|我?(?:还|還)?(?:需要|要(?!求)|得(?!到|了))(?=[\u4e00-\u9fff]{2})|我想要?|(?:记得|記得|别忘了|別忘了)要?)[\s,，]*/i;
/** "call Mum, buy milk and then the bins" -> three; "water the plants by oat milk" was "buy". */
function split(said) {
  let s = clean(said).replace(/\|/g, ' ').replace(/\b(Mr|Mrs|Ms|Dr|St)\.\s/gi, '$1 ').replace(/\b([ap])\.\s?m\b\.?/gi, '$1m').replace(/\bNo\.\s(?=\d)/g, 'No ');
  if (/^1[.)]\s/.test(s)) s = s.replace(/(^|\s)\d{1,2}[.)]\s+/g, PART);                      // "1. Milk 2. Bread"
  s = s.replace(/[,，](?!\d{3}\b)|[;、；。！？\n]|[.!?]+(?=\s|$)|(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, PART).replace(NEXT, PART)
    .replace(/(?<!\b(?:by|until|till|since|back|now and|before|just)\s)\b(?:and\s+)?(?:then|after that)\b/gi, PART).replace(/(?<!\b(?:i|we|you|he|she|they|it|is|are|should|must|can|could|will|but|not)\s)\b(?:and\s+)?also\b/gi, PART)
    .replace(/下一[个個](?!季|版|月|星期|礼拜|禮拜|阶段|階段|项目|項目|会议|會議|人)|然后|然後|接下[来來](?!的|怎|会|會)|[还還]有(?!没|沒|多|几|幾|人)|另外(?!一)|以及/g, PART)
    .replace(new RegExp(`\\bby (?=(?:(?:some|a|more|oat|soy|almond|fresh|brown|two|three|few|\\d+)\\s+)*(?:${FOOD})\\b)`, 'gi'), `${PART}buy `)
    .replace(new RegExp(`(?<!\\b(?:go|come|try|sit|stop|wait)\\s)\\band (?=(?:${DO}) (?!(?:it|them|him|her|that|this|those|these)\\b))`, 'gi'), (all, i, whole) => (clean(whole.slice(0, i).split(PART).pop()).split(' ').length > 1 ? PART : all));      // "wash and iron the shirts" is one
  const list = s.split(PART).map((x) => { let t = clean(x), before; do { before = t; t = t.replace(FILLER, ''); } while (t !== before); return t; }).filter((x) => /[\p{L}\p{N}]/u.test(x)), out = [], more_ = new RegExp(`^(?:and )?(?:(?:\\w+ )?(?:${FOOD})(?: and |$))+$`, 'i');
  for (const x of list) if (more_.test(x) && /^(?:buy|get|pick up|order)\b/i.test(out.at(-1) ?? '')) out.push(`${out.pop()}, ${x}`); else out.push(x);      // "buy milk, eggs and bread" is one
  return out.map((x) => x.slice(0, 90)).map((x) => x[0].toUpperCase() + x.slice(1));
}
const DROP = /^(?:delete|remove|drop|cancel|skip|take|forget)(?: (?:it|this|that|one|off|out|away|card|please))*$|^(?:删掉|刪掉|删除|刪除|去掉|不要|取消)(?:它|这个|這個|这张|這張|了|吧)*$/i, NO = /^(?:no|sorry|i said|i meant|it's|不是|不对|不對|我说的是|我說的是)[,，\s]+/i;
const make = (g, list) => list.map((t, i) => ({ id: `${g.now().getTime()}-${cards.length}-${i}`, text: t, due: '', mine: true, pile: '' }));
const room = () => Math.max(0, MOST - cards.filter((c) => c.pile !== 'done' && (own || c.mine)).length);
async function hear(g, hint) { busy = true; try { return clean(await g.listen(hint)); } catch { return ''; } finally { busy = false; } }      // an error is the same as nothing heard
async function add(g) {
  const said = split(await hear(g, w.hint)), free = room();
  note = !said.length ? w.nothing : !free ? w.full : said.length > free ? say(w.over, { n: said.length - free }) : '';
  if (said.length && free) { const fresh = make(g, said.slice(0, free)); past = []; heard = fresh.map((c) => c.id); at = -1; cards.push(...fresh); keep(g); screen = 'heard'; } else if (cards.length) screen = 'hello';
  draw(g);
}
/** One of the cards just said, said again: it may become two, or go. */
async function change(g) {
  const id = heard[at], i = cards.findIndex((c) => c.id === id), said = (await hear(g, w.hintOne)).replace(NO, ''), gone = DROP.test(said.replace(/[\s.。!！]+$/, '')), fresh = gone ? [] : make(g, split(said).slice(0, room() + 1));
  note = '';
  if (!gone && !fresh.length) note = w.nothing;
  else { cards.splice(i, 1, ...fresh); heard.splice(at, 1, ...fresh.map((c) => c.id)); at = -1; keep(g); if (!heard.length) settle(); }
  draw(g);
}
/** What was just heard, to look over before it is sorted. */
function heardScreen() {
  const n = heard.length, from = Math.max(0, Math.min(n - 5, at - 2)), shown = heard.slice(from, from + 5).map((id) => cards.find((c) => c.id === id)), top = 128 - (shown.length - 1) * 23, shapes = [];
  shown.forEach((c, k) => {
    const i = from + k, y = top + k * 46, on = i === at;
    shapes.push({ box: [16, y - 20, 352, 40], round: 9, fill: 0, line: on ? 15 : 4, width: on ? 3 : 2 }, picture(c.text, 40, y, 24, on || at < 0 ? 15 : 9), text(cut(c.text, 21, 290), 64, y + 1, 21, { room: 294, bold: on, light: on || at < 0 ? 15 : 9 }));
  });
  if (from + 5 < n) shapes.push({ icon: 'down', at: [192, 248], size: 18, light: 9 });
  if (from > 0) shapes.push({ icon: 'up', at: [192, 8], size: 18, light: 9 });
  shapes.push(text(String(n), 472, 74, 92, { bold: true, align: 'center' }), text(n > 1 ? w.heard : w.heardOne, 472, 132, 24, { align: 'center', light: 11 }), text(note || w.wrong, 472, 196, 19, { align: 'center', light: note ? 14 : 9, room: 186, lines: 3 }));
  return { shapes, bottom: at < 0 ? w.keysHeard : w.keysChange, words: at < 0 ? `${n} ${n > 1 ? w.heard : w.heardOne}\n${note || w.wrong}` : `${at + 1} / ${n}\n${note || shown[at - from].text}` };
}
function start(g) { note = ''; screen = queue().length ? 'now' : 'end'; draw(g); }

// ---- said while the app is closed. The words of the list are not kept, so only cards said here can be meant.
const ANY = /^(?:it|that|this|them|these|those|everything|all|one|something|它|这个|這個|那个|那個|这|這|全部|所有)$/i;
/** The one open card that is meant: by its whole name, else by words that only one card has. */
function meant(said) {
  const bare = (s) => clean(s).toLowerCase().replace(/^(?:(?:my|the|our|a|an)\s+)+|^我的|^那[张張]|\s+(?:card|task)$|[的]?卡片$/g, ''), name = bare(said), open = cards.filter((c) => c.pile !== 'done');
  if (!name || ANY.test(name)) return null;
  const parts = (s) => s.split(/[^\p{L}\p{N}'’]+/u).filter(Boolean), exact = open.filter((c) => bare(c.text) === name);
  const some = exact.length ? exact : open.filter((c) => (/[\u4e00-\u9fff]/.test(name) ? c.text.toLowerCase().includes(name) : parts(name).every((p) => parts(c.text.toLowerCase()).includes(p))));
  return some.length === 1 ? some[0] : null;
}
function moved(g, words_, text_) {
  const c = meant(text_); if (!c) return false;
  const to = /(?:tomorrow|not today)$|明天|今天不做/i.test(words_) ? 'no' : /(?:top|first)$|(?:现在|現在)$|^先/i.test(words_) ? 'now' : 'later', rest = cards.filter((x) => x !== c), line = `${w[to]}${zh ? '：' : ': '}${c.text}`;
  c.pile = to; cards = to === 'now' ? [c, ...rest] : [...rest, c]; keep(g);
  put(g, { shapes: [{ group: card(300, 158, 15, 0, [picture(c.text, -91, 0, 72), ...words(c.text, -36, 0, 172, [[34, 2], [28, 3], [24, 4], [18, 5]])]), at: [190, 122] }, ...places(to)], words: line });
  return line;
}
function onBoard(g) {
  const kept = g.load('piles', null), at_ = kept?.day === day ? kept.at.filter(([, p]) => p !== 'no').length + (kept.waits?.length ?? 0) : 0; more = at_;
  if (cards.some((c) => c.pile !== 'done') || more) {
    const p = boardScreen(g), lines = [['now', w.now], ['later', w.later], ['no', w.no]].filter(([name]) => pile(name).length).map(([name, label]) => `${label}${zh ? '：' : ': '}${pile(name).map((c) => c.text).join(zh ? '、' : ', ')}`);
    if (more) lines.push(say(w.more, { n: more }));
    put(g, { ...p, words: lines.join('\n') }); return cut(lines.join(zh ? '；' : '. '), 1, 100);
  }
  if (cards.length) { const p = endScreen(g); put(g, p); return p.words.split('\n')[0]; }
  const p = plain('sun', w.noCards, kept ? w.listed : w.helloSay, ''); put(g, p); return kept ? `${w.noCards}${zh ? '。' : '. '}${w.listed}` : w.noCards;
}

app({
  said(g, words_, found) {
    zh = g.lang.startsWith('zh'); w = !zh ? EN : g.lang === 'zh' ? ZH : HANT; day = dayText(g.now()); openOwn(g);
    return found.text ? moved(g, words_, found.text) : onBoard(g);
  },
  start(g) { zh = g.lang.startsWith('zh'); w = !zh ? EN : g.lang === 'zh' ? ZH : HANT; return look(g); },
  tap(g) {
    if (busy) return undefined;
    if (screen === 'heard') { if (at >= 0) return change(g); note = ''; deal(); keep(g); settle(); return draw(g); }
    if (screen === 'sort') return sort(g, 'no');
    if (screen === 'board') return start(g);
    if (stamping) return draw(g);
    if (screen === 'now') return done(g);
    if (screen === 'hello' || (screen === 'end' && own)) return add(g);
    return look(g, screen !== 'trouble');
  },
  up(g) {
    if (busy) return undefined;
    if (screen === 'heard') return this.choose(g, -1);
    if (stamping) return draw(g);
    if (screen === 'sort') return sort(g, 'now');
    if (screen === 'now') { note = ''; screen = 'board'; return draw(g); }
    if ((screen === 'board' || screen === 'end') && past.length) return back(g);
    if (screen === 'board') { stack = cards.filter((c) => c.pile !== 'done').map((c) => c.id); screen = 'sort'; return draw(g); }
    return this.other(g);
  },
  down(g) {
    if (busy) return undefined;
    if (screen === 'heard') return this.choose(g, 1);
    if (stamping) return draw(g);
    if (screen === 'sort') return sort(g, 'later');
    if (screen === 'now') return putOff(g);
    if (screen === 'board') {
      screen = 'hello'; note = ''; return draw(g);                                         // one swipe too many changes nothing
    }
    return this.other(g);
  },
  /** Goes round the cards just said; between the last and the first none is chosen. */
  choose(g, by) { const n = heard.length + 1; at = ((at + 1 + by + n) % n) - 1; note = ''; return draw(g); },
  /** A swipe where nothing is to be sorted. */
  other(g) {
    if (screen === 'clear' || screen === 'trouble') { openOwn(g); return draw(g); }
    if (screen === 'hello' && cards.length) { screen = cards.every((c) => c.pile === 'done') ? 'end' : 'board'; note = ''; return draw(g); }
    if (screen === 'end' && cards.some((c) => c.pile !== 'done')) { screen = 'board'; return draw(g); }
    if (screen === 'end' && !own) return look(g, true);
    if (screen === 'end') { screen = 'hello'; note = ''; return draw(g); }
    if (screen === 'hello') note = note ? '' : w.helloWords;
    return draw(g);
  },
  tick(g) { return !busy && day && dayText(g.now()) !== day ? look(g) : undefined; },      // a new day: sorted anew
});
