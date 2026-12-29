// Big Climb: a pile of work with a deadline is a mountain. Each tap is one done and one step up; a faint second climber
// stands where you should be by tonight to finish in time. All of it is worked out from the total, what is done and two
// moments, by code.
const WORDS = {
  en: {
    name: 'Big Climb', example: 'EXAMPLE', exUnit: 'essays', say: ['Say: “31 essays', 'by Thursday”'], newOne: 'A new climb', newSay: ['Say: “40 emails', 'by Friday”'],
    hint: 'How many of what, and by when? Like:\n"31 essays by Thursday"', deaf: 'I heard nothing.', noNumber: 'I heard no number.', again: 'Tap to try again.',
    toGo: '{u} to go', sub: 'How many, by when?', by: 'by {d}', late: 'was due {d}', noDay: 'no day given', tonight: 'tonight', tomorrow: 'tomorrow', ghost: 'tonight', ghostLate: 'due', you: 'you',
    more: '{n} more today', done: 'Today’s part done', ahead: '{n} ahead of today', fresh: 'Right? Then climb.', instead: 'In place of {n} {u}', over: 'You said {n}. Only {m} left.', summit: 'Summit!', all: 'All {n} {u} done', early: '{n} days early', early1: 'A day early', onDay: 'Right on time', after: 'You got there',
    keysExample: 'Tap: say your pile   Double tap: close', keysAsk: 'Tap: say it   Swipe: back', keys: 'Tap: one done   Up: new   Down: undo', keysFresh: 'Tap: yes, start   Swipe: say again', keysFreshOld: 'Tap: yes, start   Up: again   Down: old one', keysSummit: 'Tap: a new climb   Swipe: undo one',
    week: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), things: 'things', home: '{n} {u} to go', words: '{n} {u} to go, {d}. {s}',
  },
  zh: {
    name: '爬大山', example: '示例', exUnit: '篇作文', say: ['说：“周四前', '31篇作文”'], newOne: '再爬一座', newSay: ['说：“周五前', '40封邮件”'],
    hint: '多少什么，什么时候前？比如：\n“周四前31篇作文”', deaf: '什么也没听到。', noNumber: '没听到数字。', again: '轻点再试一次。',
    toGo: '{u}待完成', sub: '说多少，什么时候前', by: '{d}前', late: '本该{d}完成', noDay: '没说哪天', tonight: '今晚', tomorrow: '明天', ghost: '今晚', ghostLate: '到期', you: '你',
    more: '今天再做{n}{m}', done: '今天的份做完了', ahead: '比今天多做{n}{m}', fresh: '听对了就出发', instead: '换掉原来的{n}{u}', over: '你说了{n}，只剩{m}{u}', summit: '登顶！', all: '{n}{u}全部完成', early: '提前{n}天', early1: '提前一天', onDay: '按时完成', after: '终于到了',
    keysExample: '轻点：说说你的活儿   点两下：关闭', keysAsk: '轻点：说话   滑动：返回', keys: '轻点：做完一个   上滑：新的   下滑：撤回', keysFresh: '轻点：出发   滑动：重说', keysFreshOld: '轻点：出发   上滑：重说   下滑：旧的', keysSummit: '轻点：再爬一座   滑动：撤回一个',
    week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], months: null, things: '件事', home: '还剩{n}{u}', words: '还剩{n}{u}，{d}。{s}',
  },
};
const DAY = 86400000, MOST = 9999;
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const langOf = (g) => (g.lang === 'en' ? 'en' : 'zh');
const round = (v) => Math.round(v * 10) / 10;

// ---- what was said ----
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const ZH = { 零: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function zhNumber(s) {
  if (/^\d+$/.test(s)) return Number(s);
  let all = 0, one = 0;
  for (const c of s) {
    if (c in ZH) one = ZH[c];
    else { all += (one || 1) * ({ 十: 10, 百: 100, 千: 1000 }[c] ?? 0); one = 0; }
  }
  return all + one;
}
/** A clock time, a stretch of time, a class (7b) and the number of a year or chapter are not how many there are. */
const NOT_A_COUNT = /\b\d{1,2}(?:[:.]\d\d)? ?(?:a\.?m\b\.?|p\.?m\b\.?|o'? ?clock\b)|\b\d{1,2}:\d\d\b|\bat \d{1,2}\b|\b(?:\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten) (?:more )?(?:day|week|hour|minute|month|year)s?\b|\b(?:year|chapter|class|room|page number) \d+\b|\b\d{1,2}(?:[a-j]| [b-h])\b/g;
/** Words and figures that leave the count open: better none than a made-up one. */
const VAGUE = /\d\.\d|\b(?:few|several|couple|some|many|half)\b[a-z ]{0,8}\b(?:hundred|thousand|dozen|million)|\b(?:million|billion)\b|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:or|to) (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/;
/** The first number in an English sentence, in digits or words: [value, where it ends], or null. */
function enNumber(text) {
  const words = [...text.matchAll(/\d[\d,]*|[a-z]+/g)];
  for (let i = 0; i < words.length; i += 1) {
    if (/^\d/.test(words[i][0])) {
      const value = Number(words[i][0].replace(/,/g, '')), stop = words[i].index + words[i][0].length, more = /^ ?(k|thousand|hundred|dozen)\b/.exec(text.slice(stop));
      return more ? [value * { k: 1000, thousand: 1000, hundred: 100, dozen: 12 }[more[1]], stop + more[0].length] : [value, stop];
    }
    let all = 0, part = 0, end = 0;
    for (let j = i; j < words.length; j += 1) {
      const w = words[j][0];
      // "twenty twenty" and "one two" are two numbers, not their sum
      if (ONES.includes(w)) { if (end && (part % 100 >= 20 ? part % 10 !== 0 || ONES.indexOf(w) > 9 : part % 100 !== 0)) return null; part += ONES.indexOf(w); }
      else if (TENS.includes(w)) { if (end && part % 100 !== 0) return null; part += TENS.indexOf(w) * 10; }
      else if (w === 'hundred') part = (part || 1) * 100;
      else if (w === 'thousand') { all += (part || 1) * 1000; part = 0; }
      else if (w === 'dozen' && end) part *= 12;
      else if ((w === 'and' && end) || (w === 'a' && /^(hundred|thousand)$/.test(words[j + 1]?.[0]))) continue;
      else break;
      end = words[j].index + w.length;
    }
    if (end) return [all + part, end];
  }
  return null;
}
const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const daysBetween = (a, b) => Math.round((dayStart(b) - dayStart(a)) / DAY);
const endOf = (now, ahead) => { const d = new Date(now); d.setDate(d.getDate() + ahead); d.setHours(23, 59, 0, 0); return d.getTime(); };
/** A day of a month that is not over yet; null when there is no such day. */
function dateAhead(now, day, month = null) {
  const t = new Date(now);
  for (let i = 0; i < 14; i += 1) {
    const d = month === null ? new Date(t.getFullYear(), t.getMonth() + i, day, 23, 59) : new Date(t.getFullYear() + i, month, day, 23, 59);
    if (d.getDate() === day && d.getTime() > now) return d.getTime();
  }
  return null;
}
/** The deadline in a sentence: [the moment or null, the sentence without it]. */
function deadline(text, now) {
  const today = new Date(now).getDay();
  const count = (s) => (/^[a-z ]+$/.test(s) ? (s === 'a' ? 1 : enNumber(s)?.[0]) : zhNumber(s));
  const month = (s) => 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(s.slice(0, 3));
  const lead = '(?:(?:due |by |before |until |till )(?:on |the end of )?)';
  const finds = [
    [new RegExp(`(?:\\b(?:in|within) |${lead})(\\d+|a|[a-z]+) (day|week)s?(?: time)?\\b|\\b(\\d+|[a-z]+) (day|week)s? (?:from now|left)\\b`), (m) => { const n = count(m[1] ?? m[3]); return n > 0 && n < 400 ? endOf(now, n * ((m[2] ?? m[4]) === 'week' ? 7 : 1)) : null; }],
    [new RegExp(`${lead}?\\b(?:(next|this) )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\\b`), (m) => { const n = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(m[2]); const ahead = (n - today + 7) % 7; return endOf(now, m[1] === 'next' && !ahead ? 7 : ahead); }],
    [new RegExp(`${lead}?\\b(day after tomorrow|tomorrow|tonight|today)\\b`), (m) => endOf(now, /after/.test(m[1]) ? 2 : /tomorrow/.test(m[1]) ? 1 : 0)],
    [new RegExp(`${lead}?\\b(?:the )?weekend\\b|${lead}(?:the )?week\\b`), () => endOf(now, (7 - today) % 7)],
    [new RegExp(`${lead}?(?:\\bthe )?\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*`), (m) => dateAhead(now, Number(m[1]), month(m[2]))],
    [new RegExp(`${lead}?\\b(january|february|march|april|may|june|july|august|september|october|november|december) (?:the )?(\\d{1,2})(?:st|nd|rd|th)?\\b`), (m) => dateAhead(now, Number(m[2]), month(m[1]))],
    [new RegExp(`${lead}(?:the )?(\\d{1,2})(?:st|nd|rd|th)\\b`), (m) => dateAhead(now, Number(m[1]))],
    [/(\d{1,2}|[一二三四五六七八九十]{1,3})月(\d{1,2}|[一二三四五六七八九十]{1,3})[号號日](?:之?前)?/, (m) => dateAhead(now, zhNumber(m[2]), zhNumber(m[1]) - 1)],
    [/(\d{1,2}|[一二三四五六七八九十]{1,3})[号號](?:之?前)?/, (m) => dateAhead(now, zhNumber(m[1]))],
    [/(下)?(?:个|個)?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天末])(?:之?前)?/, (m) => {
      const n = m[2] === '末' ? 0 : '日一二三四五六'.indexOf(m[2].replace('天', '日')), monday = (d) => (d + 6) % 7;
      return endOf(now, m[1] ? 7 - monday(today) + monday(n) : (n - today + 7) % 7);
    }],
    [/大[后後]天(?:之?前)?|[后後]天(?:之?前)?|明天(?:之?前)?|今[天晚](?:之?前)?/, (m) => endOf(now, /^大/.test(m[0]) ? 3 : /^[后後]/.test(m[0]) ? 2 : /^明/.test(m[0]) ? 1 : 0)],
    [/(\d{1,3}|[一二两兩三四五六七八九十]{1,3})天(?:之?[内內后後])?/, (m) => endOf(now, zhNumber(m[1]))],
  ];
  for (const [find, when] of finds) {
    const m = find.exec(text);
    if (m) { const due = when(m); if (due) return [due, `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`]; }
  }
  return [null, text];
}
/** "31 essays by Thursday" as { total, unit, due }. null without a number: a number is never made up. */
function understand(words, now, lang) {
  const [due, rest] = deadline(String(words).toLowerCase().replace(/-/g, ' '), now);
  if (/[\u4e00-\u9fff]/.test(rest)) {
    const said = rest.replace(/一共|一下|一些|一点|一點|第[\d一二两兩三四五六七八九十百]+[章节節页頁课課个個]?|[高初小][一二三四五六]|[\d一二三四五六七八九十]+(?:年级|年級|点|點(?![\d])|小时|小時)/g, ' ');
    // "十几篇", "三十多篇", "两三百封", "1.5万": no count to go by
    if (/[几幾]|[\d十百千]\s*多|\d\.\d|[万萬]|[一二两兩三四五六七八九]{2}/.test(said)) return null;
    const all = [...said.matchAll(/(\d+|[零一二两兩三四五六七八九十百千]+)\s*((?:个|個|篇|封|箱|页|頁|份|本|道|张|張|件|条|條|章|节|節|首|套)[^\s，。,.!?！？要得前]{0,6})?/g)];
    const zh = all.find((m) => m[2]) ?? all[0];
    if (!zh) return null;
    const total = zhNumber(zh[1]), unit = (zh[2] ?? '').replace(/(?:要|得)?(?:改|批|写|回|看|读)完?$|[了吧]$/g, '');
    return total >= 1 && total <= MOST ? { total, unit: unit || WORDS.zh.things, due } : null;
  }
  const counted = rest.replace(NOT_A_COUNT, ' ');
  if (VAGUE.test(counted)) return null;
  const found = enNumber(counted);
  if (!found || !(found[0] >= 1 && found[0] <= MOST)) return null;
  const after = counted.slice(found[1]).match(/[a-z]+|[^a-z\s]+/g) ?? [], unit = [];
  for (const w of after) {
    if (!unit.length && /^(more|new|of|the|my)$/.test(w)) continue;
    if (!/^[a-z]+$/.test(w) || /^(to|by|due|before|until|left|in|for|and|from|on|at|i|still|is|are|please)$/.test(w) || unit.length === 2) break;
    unit.push(w);
  }
  return { total: found[0], unit: unit.join(' ').slice(0, 18) || (lang === 'en' ? WORDS.en.things : WORDS.zh.things), due };
}
const one = (unit) => unit.replace(/(?<=[a-z])ies$/, 'y').replace(/(ch|sh|x|ss)es$/, '$1').replace(/(?<=[a-z][^s])s$/, '');
const counted = (unit, n) => (n === 1 ? one(unit) : unit);

// ---- what is kept ----
/** Only a sound climb comes back, whatever was kept. */
function sound(c) {
  if (!c || typeof c !== 'object' || !Number.isInteger(c.total) || c.total < 1 || c.total > MOST) return null;
  if (!Number.isFinite(c.start) || Math.abs(c.start) > 8e15) return null;
  return {
    total: c.total, done: Number.isInteger(c.done) ? Math.min(c.total, Math.max(0, c.done)) : 0, start: c.start,
    unit: typeof c.unit === 'string' && c.unit.trim() ? c.unit.trim().slice(0, 18) : WORDS.en.things,
    due: Number.isFinite(c.due) && Math.abs(c.due) < 8e15 ? c.due : null,
    finished: Number.isFinite(c.finished) && Math.abs(c.finished) < 8e15 ? c.finished : null,
    fresh: c.fresh === true && !c.done,                                    // heard, and not yet said yes to
  };
}
/** How many should be done by tonight, one even share for each day; null without a deadline. */
function target(c, now) {
  if (c.due === null) return null;
  const days = Math.max(1, daysBetween(c.start, c.due) + 1), passed = Math.max(1, daysBetween(c.start, now) + 1);
  return Math.min(c.total, Math.ceil((c.total * Math.min(passed, days)) / days));
}
function dayName(t, now, w) {
  const ahead = daysBetween(now, t), d = new Date(t);
  if (ahead === 0) return w.tonight;
  if (ahead === 1) return w.tomorrow;
  if (ahead > -7 && ahead < 7) return w.week[d.getDay()];
  return w.months ? `${d.getDate()} ${w.months[d.getMonth()]}` : `${d.getMonth() + 1}月${d.getDate()}日`;
}

// ---- the mountain ----
// the mountain stands on the right, so that the words beside it never cross its ridge
const squeeze = (points) => points.map((v, i) => (i % 2 ? v : round(560 - (560 - v) * 0.84)));
// the side of the peak that lies in shadow
const SHADE = squeeze([420, 36, 448, 62, 470, 70, 506, 124, 532, 136, 560, 182, 560, 250, 500, 250, 470, 190, 480, 150, 436, 112, 446, 84]);
const STARS = [[262, 20], [288, 66], [330, 30], [306, 100], [372, 16], [512, 28], [548, 62], [490, 40]];
const FAR = [262, 250, 318, 158, 360, 146, 424, 112, 468, 92, 494, 108, 526, 82, 560, 112, 560, 250];
const RIDGE = squeeze([170, 250, 232, 206, 262, 198, 310, 130, 340, 119, 388, 60, 420, 36, 448, 62, 470, 70, 506, 124, 532, 136, 560, 182]);
const SNOW = squeeze([388, 61, 420, 36, 448, 62, 470, 71, 478, 82, 462, 79, 450, 90, 436, 68, 424, 82, 412, 64, 398, 78]);
// it goes up from the first step: no flat walk to the foot
const PATH = [300, 246, 334, 214, 446, 180, 376, 158, 482, 126, 402, 104, 468, 82, 430, 60, 442, 36];
const TOP = 442;
/** The place a share of the way up the path. */
function onPath(share) {
  const p = [];
  for (let i = 0; i < PATH.length; i += 2) p.push([PATH[i], PATH[i + 1]]);
  const long = p.slice(1).map(([x, y], i) => Math.hypot(x - p[i][0], y - p[i][1]));
  let left = Math.min(1, Math.max(0, share)) * long.reduce((a, b) => a + b, 0);
  for (let i = 0; i < long.length; i += 1) {
    if (left <= long[i] || i === long.length - 1) {
      const k = Math.min(1, left / long[i]), x = round(p[i][0] + (p[i + 1][0] - p[i][0]) * k), y = round(p[i][1] + (p[i + 1][1] - p[i][1]) * k);
      return { x, y, walked: [...p.slice(0, i + 1).flat(), x, y], ahead: [x, y, ...p.slice(i + 1).flat()] };
    }
    left -= long[i];
  }
}
/** The part of the mountain below a height: what has been climbed lights up. */
function below(points, level) {
  const out = [], n = points.length / 2;
  for (let i = 0; i < n; i += 1) {
    const ax = points[2 * i], ay = points[2 * i + 1], bx = points[2 * ((i + 1) % n)], by = points[2 * ((i + 1) % n) + 1];
    if (ay >= level) out.push(ax, ay);
    if ((ay >= level) !== (by >= level)) out.push(round(ax + ((bx - ax) * (level - ay)) / (by - ay)), level);
  }
  return out;
}
const pine = (x, y, h) => ({ area: [x, y - h, x + h * 0.36, y, x - h * 0.36, y].map(round), fill: 5 });
/** A small climber with its feet at x, y. The dark edge keeps it clear of the path behind. */
function climber(x, y, light, cheer = false) {
  const arms = cheer ? [x - 11, y - 29, x, y - 17, x + 11, y - 29] : [x - 8, y - 11, x, y - 17, x + 9, y - 13];
  const lines = [[x, y - 19, x, y - 10], [x - 7, y, x, y - 10, x + 6, y], arms, ...(cheer ? [] : [[x + 9, y - 16, x + 13, y]])];
  return [...lines.map((path) => ({ path, line: 0, width: 8 })), { circle: [x, y - 25, 7], fill: 0 }, ...lines.map((path) => ({ path, line: light, width: 3 })), { circle: [x, y - 25, 5], fill: light }];
}
const flag = (x, y, high, light) => [{ path: [x, y, x, y - high], line: light, width: 3 }, { area: [x, y - high, x + high * 0.45, y - high * 0.92, x + high * 0.95, y - high * 0.78, x + high * 0.48, y - high * 0.66, x, y - high * 0.52], fill: light }];
/** A firework: sparks around a middle. */
const burst = (x, y, r, light) => Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return { path: [x + r * 0.45 * Math.cos(a), y + r * 0.45 * Math.sin(a), x + r * Math.cos(a), y + r * Math.sin(a)].map(round), line: i % 2 ? Math.max(4, light - 6) : light, width: 3 }; });
const wideOf = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 18 : 10), 10);
/** A word in a dark tab, its left edge at x. */
const tab = (text, x, y, light, bold = false) => [{ box: [round(x), round(y - 11), wideOf(text), 22], round: 6, fill: 0 }, { text, at: [round(x + wideOf(text) / 2), round(y)], size: 18, light, bold, align: 'center' }];
/** Where one should be by tonight: an empty, dashed ghost, nothing like the climber. */
const spectre = (x, y) => {
  const edge = [x - 10, y, x - 10, y - 17, x - 6, y - 25, x, y - 28, x + 6, y - 25, x + 10, y - 17, x + 10, y, x + 5, y - 5, x, y, x - 5, y - 5].map(round);
  return [{ area: edge, fill: 0 }, { path: [...edge, edge[0], edge[1]], line: 11, width: 2, dash: [4, 3] }, { circle: [round(x - 3.5), round(y - 18), 2], fill: 11 }, { circle: [round(x + 3.5), round(y - 18), 2], fill: 11 }];
};
/** share: how far up; ghost: where one should be, or null; steps: a stone for each thing when they are few. */
function mountain({ share, ghost = null, ghostWord = '', you = '', steps = 0, faint = false, summit = false }) {
  const me = onPath(share), body = [...RIDGE, 560, 250];
  const out = [{ area: FAR, fill: 1, line: 2, width: 2 }, { area: body, fill: 2 }];
  if (!summit) out.push(...STARS.map(([x, y], i) => ({ circle: [x, y, i % 3 ? 1.5 : 2.5], fill: faint ? 3 : 6 })), { path: [268, 30, 274, 24, 280, 30], line: 4, width: 2 }, { path: [284, 36, 289, 31, 294, 36], line: 4, width: 2 });
  const climbed = summit ? body : share > 0 ? below(body, me.y) : [];
  if (climbed.length >= 6) out.push({ area: climbed, fill: 4 });
  out.push({ area: SHADE, fill: 1 });
  out.push({ path: RIDGE, line: faint ? 4 : 8, width: 3 }, { area: SNOW, fill: faint ? 4 : summit ? 11 : 8 });
  out.push({ path: me.ahead, line: 5, width: 3, dash: [2, 8] });
  if (share > 0) out.push({ path: me.walked, line: faint ? 7 : 15, width: 8 });
  if (steps > 1 && steps <= 40) for (let i = 1; i < steps; i += 1) { const s = onPath(i / steps); out.push(i / steps <= share ? { circle: [s.x, s.y, 2], fill: 0 } : { circle: [s.x, s.y, 2.5], fill: 8 }); }
  out.push(pine(254, 250, 22), pine(270, 250, 14), pine(522, 250, 28), pine(544, 248, 18), pine(504, 250, 15));
  if (!summit) out.push(...flag(TOP, 36, 28, faint ? 5 : 11));
  if (ghost !== null && !summit) {
    const at = onPath(ghost), near = Math.abs(at.x - me.x) < 26 && Math.abs(at.y - me.y) < 50, x = near ? me.x + 28 : at.x, y = near ? me.y : at.y;
    // its word on the side away from the climber, turned round at the edge
    const wide = wideOf(ghostWord), right = x >= me.x ? x + 14 + wide <= 558 : x < 340;
    out.push(...spectre(x, y), ...tab(ghostWord, right ? x + 14 : x - 14 - wide, y - (right === x >= me.x ? 12 : 36), 9));
  }
  if (!faint && !summit) {
    out.push(...climber(me.x, me.y, 15));
    // over the head; beside it when the head is at the top
    if (you) out.push(...(me.y > 66 ? tab(you, me.x - wideOf(you) / 2, me.y - 44, 15, true) : tab(you, me.x - 16 - wideOf(you), me.y - 24, 15, true)));
  }
  return out;
}
const T = (text, y, size, more = {}) => ({ text: String(text), at: [16, y], size, ...more });

app({
  start(g) { this.load(g); this.view = 'climb'; this.draw(g); },
  load(g) {
    // the climb stands under one of two names, see move()
    const next = g.load('next', null);
    this.slot = next ? 'next' : 'climb';
    this.climb = sound(next ?? g.load('climb', null));
    this.old = sound(g.load('old', null));
    this.note = ''; this.instead = ''; this.over = '';
  },
  keep(g) {
    const other = this.slot === 'climb' ? 'next' : 'climb';
    g.save(this.slot, this.climb); g.save('old', this.old);
    if (g.load(other, null) !== null) g.save(other, null);
    const c = this.climb, w = WORDS[langOf(g)], left = c ? c.total - c.done : 0;
    const line = left ? say(w.home, { n: left, u: counted(c.unit, left) }) : '';
    if (!left) g.home(null);
    else {
      const wide = [...line].reduce((n, ch) => n + (ch > '\u2e7f' ? 2 : 1), 0);
      if (wide <= 40) g.home(line, c.due !== null && c.due > g.now().getTime() ? c.due : null); else g.home(null);
    }
  },
  /** For a sentence that would take a climb away or finish more than is left: the climb moves to its other name. CanUEven
   *  sees that something kept is gone, so it asks for a tap before anything is changed, and can put it back afterwards. */
  move() { this.slot = this.slot === 'climb' ? 'next' : 'climb'; },
  draw(g, spark = 0, quiet = false) {
    const lang = langOf(g), w = WORDS[lang], now = g.now().getTime(), c = this.climb;
    this.day = dayStart(now);
    // the first line of the words is one line on the glasses
    const short = (line) => ([...line].reduce((n, ch) => n + (ch > '\u2e7f' ? 2 : 1), 0) <= 44 ? line : line.replace(/^(.*?[.。])\s*/, '$1\n').replace(/^(.{20}).{3,}(?=\n)|^(.{20})[^\n]{3,}$/, '$1$2..'));
    const fits = (words) => { const [first, ...rest] = words.split('\n'); return [short(first), ...rest].join('\n'); };
    const put = (shapes, bottom, words) => g.draw(quiet ? { shapes, words: fits(words) } : { shapes, bottom, words: fits(words) });
    if (!c) {
      const shapes = [...mountain({ share: 0.3, ghost: 0.62, ghostWord: w.ghost, you: w.you, steps: 31 }), T(w.example, 24, 20, { light: 7 }), T(22, 80, 96, { bold: true }), T(say(w.toGo, { u: w.exUnit }), 140, 24, { room: 230 }),
        ...(this.note ? [T(this.note, 176, 20, { bold: true, room: 230, lines: 2 }), T(w.again, 208, 20, { room: 220 })] : [T(w.say[0], 180, 20), T(w.say[1], 208, 20)])];
      return put(shapes, w.keysExample, `${this.note || `${w.example}: 22 ${say(w.toGo, { u: w.exUnit })}`}\n${w.say.join(' ')}`);
    }
    if (this.view === 'ask') {
      const shapes = [...mountain({ share: c.done / c.total, faint: true }), T(w.newOne, 62, 24, { bold: true }), T(w.sub, 98, 20, { light: 8, room: 250 }), ...(this.note ? [T(this.note, 130, 20, { bold: true, room: 260 }), T(w.again, 156, 20)] : []), T(w.newSay[0], 180, 20), T(w.newSay[1], 208, 20)];
      return put(shapes, w.keysAsk, `${this.note || w.newOne}\n${w.newSay.join(' ')}`);
    }
    const left = c.total - c.done, unit = counted(c.unit, left);
    if (!left) {
      const early = c.due === null ? null : daysBetween(c.finished ?? now, c.due);
      const when = early === null || early < 0 ? w.after : early === 0 ? w.onDay : early === 1 ? w.early1 : say(w.early, { n: early });
      const all = say(w.all, { n: c.total, u: counted(c.unit, c.total) });
      const bursts = [...burst(300, 62, 20 + spark * 8, 15), ...burst(522, 46, 26 - spark * 5, 13), ...burst(268, 170, 12 + spark * 5, 11)];
      const shapes = [...mountain({ share: 1, summit: true }), ...flag(TOP, 36, 32, 15), ...climber(TOP - 17, 57, 15, true), ...bursts, T(w.summit, 62, 60, { bold: true }), T(all, 122, 24, { room: 230, lines: 2 }), T(this.over || when, 172, 20, { light: 11, room: 250 })];
      return put(shapes, w.keysSummit, `${w.summit} ${all}\n${this.over || when}`);
    }
    const goal = target(c, now), late = c.due !== null && now > c.due;
    const by = c.due === null ? w.noDay : say(late ? w.late : w.by, { d: dayName(c.due, now, w) });
    const m = /^[个個篇封箱页頁份本道张張件条條章节節首套]/.exec(c.unit)?.[0] ?? '个';
    const status = goal === null ? '' : goal > c.done ? say(w.more, { n: goal - c.done, m }) : goal < c.done ? say(w.ahead, { n: c.done - goal, m }) : w.done;
    const fresh = c.fresh;
    const shapes = [...mountain({ share: c.done / c.total, ghost: goal === null ? null : goal / c.total, ghostWord: late ? w.ghostLate : w.ghost, you: w.you, steps: c.total }),
      T(left, 66, 96, { bold: true, room: 250 }), T(say(w.toGo, { u: unit }), 126, 24, { room: 236 }), T(by, 156, 20, { light: 8, room: 232 }), T(status, 192, 20, { bold: true, room: 216 }),
      ...(this.instead || fresh ? [T(this.instead || w.fresh, 220, 20, { light: 8, room: 232 })] : [])];
    put(shapes, fresh ? (this.old ? w.keysFreshOld : w.keysFresh) : w.keys, `${say(w.words, { n: left, u: unit, d: by, s: status }).trim()}${this.instead ? `${status && (w === WORDS.zh ? '。' : '.')}\n${this.instead}` : ''}`);
  },
  /** A new pile. The one it replaces is kept to go back to; a finished one never pushes out an unfinished one. */
  begin(g, heard, replaced = null) {
    const c = this.climb;
    if (replaced) this.old = replaced;
    else if (c && c.done > 0 && (c.done < c.total || !this.old || this.old.done === this.old.total)) this.old = c;
    this.climb = { total: heard.total, done: 0, unit: heard.unit, due: heard.due, start: g.now().getTime(), finished: null, fresh: true };
    this.view = 'climb'; this.note = ''; this.keep(g);
  },
  step(g, by) {
    const c = this.climb, was = c.done;
    c.done = Math.min(c.total, Math.max(0, c.done + by));
    c.fresh = false;
    c.finished = c.done === c.total ? (was === c.total ? c.finished : g.now().getTime()) : null;
    this.keep(g);
  },
  async tap(g) {
    if (this.busy) return;
    const c = this.climb;
    if (this.view === 'climb' && c) {
      // the first tap only says yes to what was heard
      if (c.fresh) { c.fresh = false; this.keep(g); return this.draw(g); }
      if (c.done < c.total) {
        this.step(g, 1); this.draw(g);
        if (c.done === c.total) this.cheer(g);
        return;
      }
      // at the top one tap asks for the next pile; a swipe comes back here
      this.view = 'ask'; this.note = ''; this.draw(g);
    }
    const w = WORDS[langOf(g)];
    this.busy = true;
    try {
      const said = await g.listen(w.hint);
      const heard = said.trim() ? understand(said, g.now().getTime(), langOf(g)) : null;
      if (heard) this.begin(g, heard); else this.note = said.trim() ? w.noNumber : w.deaf;
    } catch (error) { this.note = error.message; } finally { this.busy = false; }
    this.draw(g);
  },
  /** The fireworks move twice, then stand still. */
  cheer(g) {
    for (const n of [1, 2]) setTimeout(() => { if (this.view === 'climb' && this.climb && this.climb.done === this.climb.total) this.draw(g, n); }, n * 1100);
  },
  swipe(g, down) {
    if (this.busy) return;
    this.note = '';
    const c = this.climb;
    if (!c) return this.draw(g);
    if (this.view === 'ask') this.view = 'climb';
    else if (c.done === c.total) this.step(g, -1);
    else if (down && c.done) this.step(g, -1);
    else if (down && this.old) { this.climb = this.old; this.old = null; this.keep(g); }
    else this.view = 'ask';
    this.draw(g);
  },
  up(g) { this.swipe(g, false); },
  down(g) { this.swipe(g, true); },
  tick(g) { if (dayStart(g.now().getTime()) !== this.day) this.draw(g); },
  said(g, words, found) {
    this.load(g); this.view = 'climb';
    const c = this.climb, text = words.toLowerCase();
    if (found.ask) {
      if (!c || !this.mine(text, c)) return false;
    } else if (found.text !== undefined) {
      // without the climb's own name only a real pile with a day counts: "I have to read one book" is not one
      const heard = understand(words, g.now().getTime(), langOf(g));
      const pile = heard && heard.due !== null && heard.total >= 5 && ![WORDS.en.things, WORDS.zh.things].includes(heard.unit);
      if (!heard || !(/climb|爬/.test(found.say) || pile)) return false;
      const going = c && c.done < c.total ? c : null, left = going && going.total - going.done;
      if (going) { const w = WORDS[langOf(g)]; this.move(); this.instead = say(w.instead, { n: left, u: counted(going.unit, left) }).replace(/(\d)(?=[a-z])/i, '$1 '); }
      this.begin(g, heard, going);
    } else {
      if (!c || c.done === c.total || !this.mine(text, c)) return false;
      const n = found.number ?? 1;
      if (!(n >= 1 && Number.isInteger(n))) return false;
      const left = c.total - c.done;
      if (n > left) { this.move(); this.over = say(WORDS[langOf(g)].over, { n, m: left, u: counted(c.unit, left) }); }
      this.step(g, n);
    }
    this.draw(g, 0, true);
  },
  /** Is the sentence about this pile: does it name what is being climbed, or the climb itself? */
  mine(text, c) {
    if (/climb|爬/.test(text)) return true;
    const named = /(essay|email|box|page)/.exec(text)?.[1] ?? /(作文|邮件|郵件|箱|试卷|試卷|页|頁|篇|封|份)/.exec(text)?.[1];
    return Boolean(named) && c.unit.includes(named);
  },
});
