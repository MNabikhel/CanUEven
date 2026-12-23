const FIELDS = {};
// Counting something each day: the ring fills towards the goal, small bars show the last seven days. Starts at 0 every
// morning. FIELDS: { name, thing, goal }, goal 0: none. Kept: { v: 1, day, n, past: { day: n } }, whatever the goal is.
const WORDS = {
  en: {
    name: 'Count', today: 'Today', of: 'of {n}', left: '{n} to go', reached: 'Goal reached', days: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    more: ['Tap: 1 more', 'Up: 10 more'], less: 'Down: 1 less', said: '{n} today', saidOf: '{n} of {m} today',
  },
  zh: {
    name: '计数', today: '今天', of: '目标{n}', left: '还差{n}', reached: '目标达成', days: ['日', '一', '二', '三', '四', '五', '六'],
    more: ['轻点：加1', '上滑：加10'], less: '下滑：减1', said: '今天{n}', saidOf: '今天{n}，目标{m}',
  },
  'zh-Hant': {
    name: '計數', today: '今天', of: '目標{n}', left: '還差{n}', reached: '目標達成', days: ['日', '一', '二', '三', '四', '五', '六'],
    more: ['輕點：加1', '上滑：加10'], less: '下滑：減1', said: '今天{n}', saidOf: '今天{n}，目標{m}',
  },
};
const MOST = 99999, RING = [108, 138, 88], LEFT = 232, ROOM = 328;             // the ring; the words beside it
const BARS = { step: 48, foot: 220, high: 44, least: 6, letters: 238 };
const wordsOf = (g) => WORDS[g.lang] ?? WORDS.en;
const fillIn = (text, n, m) => text.replace('{n}', n).replace('{m}', m);
const whole = (v, most) => (Number.isInteger(v) && v >= 0 ? Math.min(v, most) : 0);
const GOAL = whole(FIELDS.goal, 9999);

/** The day as it is on the wearer's own clock, by days before it. */
const dayOf = (d, back = 0) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12), two = (v) => String(v).padStart(2, '0'); return `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}`; };

// How wide bold letters are, rather too much than too little: it decides the size of the name.
const wide = (c) => (c > '\u2e7f' ? 1 : /[iljtfrI.,:;'!| ()[\]]/.test(c) ? 0.36 : /[mwMW@%]/.test(c) ? 0.95 : /[A-Z]/.test(c) ? 0.72 : 0.6);
function linesOf(text, size, room) {
  let lines = 1, at = 0;
  for (const part of text.match(/[\u2e80-\uffef]|\s+|[^\s\u2e80-\uffef]+/g) ?? []) {
    const w = [...part].reduce((n, c) => n + wide(c), 0) * size;
    if (part.trim() && at && at + w > room) { lines++; at = 0; }
    at += w;
  }
  return at > room && lines === 1 ? 9 : lines;                                 // one long word: smaller letters suit it better
}

// ---- what was said ----
const TRADITIONAL = '個兩萬點剛經過書讀頁臥撐運動鍛鍊練習單詞喫飯藥維聽寫電話語畫圈組條顆隻遍開關車騎還達標錢學', SIMPLIFIED = '个两万点刚经过书读页卧撑运动锻炼练习单词吃饭药维听写电话语画圈组条颗只遍开关车骑还达标钱学';
const plain = (s) => [...String(s ?? '').normalize('NFKC').toLowerCase().replace(/['’]/g, '')].map((c) => { const i = TRADITIONAL.indexOf(c); return i < 0 ? c : SIMPLIFIED[i]; }).join('');
const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const TIMES = { dozen: 12, hundred: 100, thousand: 1000 };
const SMALL_TALK = new Set('i ive im just now have had did do done made make finished completed took take drank drink ate eat ran run walked walk swam read wrote smoked another more my the of and so far today again plus add extra times time reps rep it them ok okay yes well um uh please'.split(' '));
const stem = (w) => (w.length > 3 ? w.replace(/(ss|sh|ch|x)es$/, '$1').replace(/ies$/, 'y').replace(/([^s])s$/, '$1') : w.replace(/^ups$/, 'up'));
/** 二十五, 一百零五, 一百二, 两千: a number, or NaN. */
function chineseNumber(s) {
  if (/^\d+$/.test(s)) return Number(s);
  let all = 0, part = 0, digit = null, unit = 0;
  for (const c of s) {
    const d = '零一二三四五六七八九'.indexOf(c === '两' ? '二' : c === '〇' ? '零' : c), u = { 十: 10, 百: 100, 千: 1000, 万: 10000 }[c];
    if (d >= 0) { if (digit) return NaN; digit = d; if (d === 0) unit = 0; } else if (u === 10000) { all = (part + (digit ?? 0)) * u; part = 0; digit = null; unit = u; } else { part += (digit ?? 1) * u; digit = null; unit = u; }
  }
  return all + part + (digit ?? 0) * (unit > 10 && digit ? unit / 10 : 1);
}
/** How many a sentence says were done, or 0: one number, and beside it only small talk and the counted thing. */
function numberIn(words) {
  const things = [FIELDS.thing, FIELDS.name].map(plain).filter(Boolean), known = things.join(' ');
  let text = plain(words).replace(/(\d)[,](?=\d{3}\b)/g, '$1');
  if (/[?？]|\d\.\d|[-−]\s?\d/.test(text) || /吗/.test(text)) return 0;
  for (const t of things) if (/[\u3400-\u9fff]/.test(t)) text = text.split(t).join(' ');
  const numbers = [];
  // Chinese: what is left beside the number has to be small talk, a counting word or a part of the thing's own name
  let odd = false;
  text = text.replace(/[\u3007\u3400-\u9fff\d]*[\u3007\u3400-\u9fff][\u3007\u3400-\u9fff\d]*/g, (run) => {
    const left = run.replace(/\d+|[零〇一二两三四五六七八九十百千万]+/g, (n) => { numbers.push(chineseNumber(n)); return ' '; })
      .replace(/我|刚才|刚刚|刚|今天|现在|已经|又|再|多|加|来|完成|做|喝|吃|跑|走|读|看|写|背|抽|完|了|好|个|次|下|遍/g, '');
    const units = /[水茶奶]|咖啡/.test(known) ? '杯瓶' : '';
    if ([...left].some((c) => c.trim() && !known.includes(c) && !units.includes(c))) odd = true;
    return ' ';
  });
  if (odd) return 0;
  const own = new Set((known.match(/[a-z]+/g) ?? []).map(stem)), joined = things.map((t) => (t.match(/[a-z]+/g) ?? []).map(stem).join(''));
  let all = 0, part = null, one = false, thing = false; const rest = [], close = () => { if (part !== null) numbers.push(all + part); all = 0; part = null; };
  for (const t of text.match(/[a-z]+|\d+/g) ?? []) {
    if (/^\d/.test(t)) { close(); part = Number(t); } else if (Object.hasOwn(ONES, t)) {
      const n = ONES[t]; if (part !== null && (n < 10 ? part % 10 || part % 100 === 10 : part % 100)) close();      // 'five six' are two numbers
      part = (part ?? 0) + n;
    } else if (Object.hasOwn(TIMES, t)) { const n = (part || 1) * TIMES[t]; if (t === 'thousand') { all += n; part = 0; } else part = n; } else if (t === 'and' && part !== null) continue;
    else { close(); if (/^(a|an|another)$/.test(t)) one = true; else if (own.has(stem(t))) thing = true; else if (!SMALL_TALK.has(t)) rest.push(stem(t)); }
  }
  close();
  if (rest.length && !joined.includes(rest.join(''))) return 0;
  if (!numbers.length && one && (thing || rest.length)) return 1;               // 'another glass'
  return numbers.length === 1 && numbers[0] > 0 && numbers[0] <= MOST ? numbers[0] : 0;
}

app({
  start(g) { this.read(g); this.today(g); this.draw(g); },
  /** What was kept. said() runs without start, so it reads it too: else one spoken sentence would begin the count at 0. */
  read(g) {
    const kept = g.load('kept'), ok = kept && typeof kept === 'object' && kept.v === 1 && /^\d{4}-\d\d-\d\d$/.test(kept.day);
    this.day = ok ? kept.day : dayOf(g.now()); this.n = ok ? whole(kept.n, MOST) : 0; this.past = {};
    if (ok && kept.past && typeof kept.past === 'object') for (const [day, n] of Object.entries(kept.past)) if (/^\d{4}-\d\d-\d\d$/.test(day) && whole(n, MOST)) this.past[day] = whole(n, MOST);
  },
  /** A new day begins at 0, and the old one goes to the others. True when it did. */
  today(g) {
    const now = g.now(), day = dayOf(now); if (day === this.day) return false;
    // a flight can also lead back to a day that had begun: then its count goes on
    const all = { ...this.past, [this.day]: this.n }; this.day = day; this.n = all[day] ?? 0; this.past = {};
    for (const [d, n] of Object.entries(all)) if (n && d !== day && d >= dayOf(now, 6) && d <= dayOf(now, -1)) this.past[d] = n;
    this.save(g); return true;
  },
  save(g) { g.save('kept', { v: 1, day: this.day, n: this.n, past: this.past }); },
  change(g, by) {
    this.today(g); const n = Math.min(MOST, Math.max(0, this.n + by));
    if (n !== this.n) { this.n = n; this.save(g); }
    this.draw(g);
  },
  tap(g) { this.change(g, 1); },
  up(g) { this.change(g, 10); },
  down(g) { this.change(g, -1); },
  tick(g) { if (this.today(g) || g.time(g.now()) !== this.clock) this.draw(g); },
  /** 'I did 20 push-ups', '20', '我做了20个'. found: { number, text }, what was already read out of it. */
  said(g, words, found) {
    if (found?.text && !numberIn(`1 ${found.text}`)) return false;
    const given = typeof found?.number === 'string' ? numberIn(found.number) : found?.number, n = given ?? numberIn(words);
    if (!Number.isInteger(n) || n < 1 || n > MOST) return false;
    this.read(g);
    if (found?.ask) this.draw(g); else this.change(g, n);        // only looking: not counted once more
    return true;
  },
  draw(g) {
    const w = wordsOf(g), now = g.now(), n = this.n, done = GOAL > 0 && n >= GOAL, [x, y, r] = RING, name = String(FIELDS.name || w.name), number = String(n);
    this.clock = g.time(now);
    const shapes = [{ text: this.clock, at: [560, 20], size: 20, align: 'right', light: 4 }];
    // the ring: it only looks closed when the goal is reached
    if (!GOAL) shapes.push({ circle: [x, y, r], line: 4, width: 3 });
    else if (done) shapes.push({ circle: [x, y, r], line: 15, width: 8 });
    else { shapes.push({ circle: [x, y, r], line: 1, width: 8 }); if (n) shapes.push({ arc: [x, y, r, 0, Math.min(350, (360 * n) / GOAL)], line: 15, width: 8 }); }
    shapes.push({ text: number, at: [x, y], size: number.length > 3 ? 36 : 60, bold: true, align: 'center' });      // four digits at 60 nearly touch the ring
    if (done) shapes.push({ icon: 'check', at: [x, y + 50], size: 32, width: 3, light: 15 });
    else if (GOAL) shapes.push({ text: fillIn(w.of, GOAL), at: [x, y + 48], size: 20, align: 'center', light: 4 });
    // the name, large when it fits into two lines, and what is left
    const size = linesOf(name, 36, ROOM) <= 2 ? 36 : 24, most = size === 36 ? 2 : 3, need = linesOf(name, size, ROOM), lines = need === 9 ? 1 : Math.min(most, need), high = size * 1.22, first = lines === 1 ? 88 : 70;
    const status = done ? w.reached : GOAL ? fillIn(w.left, GOAL - n) : w.today, last = first + (lines - 1) * high;
    shapes.push({ text: name, at: [LEFT, first + ((lines - 1) * high) / 2], size, bold: true, room: ROOM, lines: need === 9 ? 1 : most, light: 15 }, { text: status, at: [LEFT, last + (size === 36 ? 39 : 35)], size: 24, light: done ? 15 : 4 });
    // seven days, today at the right. A low mark: nothing that day. One day far above all others is drawn as a broken bar,
    // so that the others can still be told apart.
    const days = [6, 5, 4, 3, 2, 1].map((back) => this.past[dayOf(now, back)] ?? 0).concat(n), [highest, second] = [...days].sort((a, b) => b - a), top = Math.max(GOAL || 10, second ? Math.min(highest, 2.5 * second) : highest);
    days.forEach((v, i) => {
      const at = LEFT + 7 + i * BARS.step, is = i === 6, tall = v ? Math.max(BARS.least, Math.round(BARS.high * Math.min(1, v / top) ** 0.7)) : 0;
      shapes.push(tall ? { box: [at - 6, BARS.foot - tall, 12, tall], round: 3, fill: is ? 15 : 4 } : { box: [at - 6, BARS.foot - 3, 12, 3], round: 1, fill: is ? 4 : 1 });
      if (v > top) shapes.push({ box: [at - 7, BARS.foot - tall + 10, 14, 4], fill: 0 });
      shapes.push({ text: w.days[(now.getDay() + i + 1) % 7], at: [at, BARS.letters], size: 20, bold: is, align: 'center', light: is ? 15 : 4 });
    });
    g.draw({ shapes, bottom: [...(n < MOST ? w.more : []), ...(n ? [w.less] : [])].join('   '), words: `${name}\n${GOAL ? `${fillIn(w.saidOf, n, GOAL)}\n${status}` : fillIn(w.said, n)}` });
  },
});
