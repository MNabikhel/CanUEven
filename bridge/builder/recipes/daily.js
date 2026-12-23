const FIELDS = {};
// A short list to tick off every day: one to eight lines, empty again each morning. The chosen line is large and bright,
// the others wait small and dim round it. FIELDS: { name, items }. Kept: { v: 1, day, done: [texts] }.
const WORDS = {
  en: {
    name: 'Every day', all: 'All done', again: 'Starts fresh tomorrow', of: '{n} of {m} done', now: 'Now: ', isDone: 'Done: ',
    tick: 'Tap: done', untick: 'Tap: not done', move: 'Swipe: move', list: 'Tap: see the list',
  },
  zh: {
    name: '每天', all: '全部完成', again: '明天重新开始', of: '完成{n}/{m}', now: '现在：', isDone: '已完成：',
    tick: '轻点：打勾', untick: '轻点：取消打勾', move: '滑动：换一个', list: '轻点：看清单',
  },
  'zh-Hant': {
    name: '每天', all: '全部完成', again: '明天重新開始', of: '完成{n}/{m}', now: '現在：', isDone: '已完成：',
    tick: '輕點：打勾', untick: '輕點：取消打勾', move: '滑動：換一個', list: '輕點：看清單',
  },
};
const ROWS = 4, STEP = 40, MIDDLE = 166, TEXT = 64, ROOM = 480;                // four lines are seen at a time
const wordsOf = (g) => WORDS[g.lang] ?? WORDS.en;
const fillIn = (text, n, m) => text.replace('{n}', n).replace('{m}', m);
const ITEMS = [...new Set((Array.isArray(FIELDS.items) ? FIELDS.items : []).map(String).filter((t) => t.trim()))].slice(0, 8);
/** The day as it is on the wearer's own clock. */
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// How wide bold letters are, rather too much than too little: it decides the size of a line.
const wide = (c) => (c > '\u2e7f' ? 1 : /[iljtfrI.,:;'!| ()[\]]/.test(c) ? 0.36 : /[mwMW@%]/.test(c) ? 0.95 : /[A-Z]/.test(c) ? 0.72 : 0.6);
const widthOf = (text, size) => [...text].reduce((n, c) => n + wide(c), 0) * size;

// ---- what was said ----
const TRADITIONAL = '個兩萬點剛經過書讀頁臥撐運動鍛鍊練習單詞喫飯藥維聽寫電話語畫圈組條顆隻遍開關車騎還達標錢學沒嗎澆掃擦燈貓寶記帳賬買倉體裡裏樂鋼雞蘋鈣魚腦護膚髮臉齒樓貼報紙郵', SIMPLIFIED = '个两万点刚经过书读页卧撑运动锻炼练习单词吃饭药维听写电话语画圈组条颗只遍开关车骑还达标钱学没吗浇扫擦灯猫宝记账账买仓体里里乐钢鸡苹钙鱼脑护肤发脸齿楼贴报纸邮';
const COUNTS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, hundred: 100 };
const SMALL_TALK = new Set('i ive im just now have had did do done doing made make finished finish completed complete took take taken taking went go going gone been with my the a an of and also so today already for to it ok okay yes well um uh please tick off check'.split(' ').concat(['我', '和', '跟', '还']));
const plain = (s) => [...String(s ?? '').normalize('NFKC').toLowerCase().replace(/['’]/g, '')].map((c) => { const i = TRADITIONAL.indexOf(c); return i < 0 ? c : SIMPLIFIED[i]; }).join('');
const OLD = { drank: 'drink', drunk: 'drink', ate: 'eat', eaten: 'eat', ran: 'run', wrote: 'write', written: 'write', swam: 'swim', slept: 'sleep', fed: 'feed', rode: 'ride', sang: 'sing', meditation: 'meditate', brought: 'bring', called: 'call' };
/** The same word whether it is 'stretching', 'stretched' or 'stretch'. */
const stem = (w) => { const s = OLD[w] ?? w; return (s.length > 4 ? s.replace(/(ing|ed|es|s)$/, '').replace(/([b-df-hj-np-tv-z])\1$/, '$1') : s.replace(/([^s])s$/, '$1')).replace(/(?<=..)e$/, ''); };
/** Chinese numbers up to 99 as digits, so that 十页 and 10页 are the same. */
const digits = (s) => s.replace(/([一二两三四五六七八九])?十([一二三四五六七八九])?|[一二两三四五六七八九]/g, (all, tens, ones) => { const v = (c) => '一二三四五六七八九'.indexOf(c === '两' ? '二' : c) + 1; return all.includes('十') ? (tens ? v(tens) : 1) * 10 + (ones ? v(ones) : 0) : v(all); });
/** The words that matter: English ones by their stem, Chinese without 'did', 'finished', 'today'. */
function partsOf(text) {
  const parts = [];
  for (const t of digits(plain(text).replace(/今天|已经|刚才|刚刚|刚|做|完成|完|了|过|把|好(?!好)/g, (m, at, s) => (/[\u3400-\u9fff]/.test(s) ? '' : m))).match(/[a-z]+|\d+|[\u3400-\u9fff]/g) ?? []) {
    if (/[a-z]/.test(t)) { if (Object.hasOwn(COUNTS, t)) parts.push(String(COUNTS[t])); else if (!SMALL_TALK.has(t)) parts.push(stem(t)); } else if (!SMALL_TALK.has(t)) parts.push(t);
  }
  return parts;
}
/** The lines a sentence says are done: [] when it says anything else as well. */
function itemsIn(text) {
  if (/[?？]|吗|嗎|^\s*(?:did|have|do) i\b/i.test(text)) return [];
  const same = ITEMS.filter((t) => plain(t).trim() === plain(text).replace(/[.!。！]+$/, '').trim()); if (same.length) return same;
  const said = partsOf(text), all = ITEMS.map((item) => ({ item, parts: partsOf(item) })).filter((i) => i.parts.length); if (!said.length) return [];
  const run = said.join(' '), whole = all.filter((i) => ` ${run} `.includes(` ${i.parts.join(' ')} `));
  const full = whole.filter((i) => !whole.some((o) => o !== i && o.parts.length > i.parts.length && ` ${o.parts.join(' ')} `.includes(` ${i.parts.join(' ')} `)));
  if (full.length) return said.every((p) => full.some((i) => i.parts.includes(p))) ? full.map((i) => i.item) : [];
  const some = all.filter((i) => said.every((p) => i.parts.includes(p)) && (said.length > 1 || said[0].length > 2));      // 'my vitamins' for 'Take two vitamins'
  return some.length === 1 ? [some[0].item] : [];
}

app({
  start(g) { this.read(g); this.draw(g); },
  /** What was kept, on the day it is now. said() runs without start, so it reads it too. */
  read(g) {
    const kept = g.load('kept'), ok = kept && typeof kept === 'object' && kept.v === 1 && Array.isArray(kept.done);
    if (!ITEMS.length) ITEMS.push(String(FIELDS.name || wordsOf(g).name));
    this.day = ok && typeof kept.day === 'string' ? kept.day : dayOf(g.now());
    this.done = new Set(ok ? kept.done.filter((t) => typeof t === 'string').slice(0, 40) : []);
    if (!this.today(g)) this.begin();
  },
  /** The first open line is the chosen one. */
  begin() { this.at = Math.max(0, ITEMS.findIndex((t) => !this.done.has(t))); this.calm = this.all(); },
  all() { return ITEMS.every((t) => this.done.has(t)); },
  /** A new day: every box is empty again. True when it began. */
  today(g) {
    const day = dayOf(g.now()), back = (Date.parse(this.day) - Date.parse(day)) / 86400000;
    if (day === this.day || back === 1) return false;                         // a clock put back a day, or a flight west: the ticks stay
    this.day = day; this.done.clear(); this.begin(); this.save(g); return true;
  },
  // ticks of lines that are not in the list any more are kept for the day: they may come back
  save(g) { g.save('kept', { v: 1, day: this.day, done: [...this.done] }); },
  tap(g) {
    if (this.today(g)) return this.draw(g);                                   // what was seen was yesterday's list
    if (this.calm) { this.calm = false; return this.draw(g); }
    const item = ITEMS[this.at];
    if (!this.done.delete(item)) this.done.add(item);
    this.calm = this.all(); this.save(g); this.draw(g);
  },
  up(g) { this.move(g, -1); },
  down(g) { this.move(g, 1); },
  move(g, by) {
    if (!this.today(g)) { if (this.calm) this.calm = false; else this.at = (this.at + by + ITEMS.length) % ITEMS.length; }
    this.draw(g);
  },
  tick(g) { if (this.today(g) || g.time(g.now()) !== this.clock) this.draw(g); },
  /** 'I did my stretching', '我做完了拉伸'. found: { number, text }, what was already read out of it. */
  said(g, words, found) {
    const items = itemsIn(String(found?.text || words || '')); if (!items.length) return false;
    this.read(g); for (const t of items) this.done.add(t);
    this.at = ITEMS.indexOf(items.at(-1)); this.calm = this.all(); this.save(g); this.draw(g); return true;
  },
  draw(g) {
    const w = wordsOf(g), name = String(FIELDS.name || w.name), many = ITEMS.length, ticked = ITEMS.filter((t) => this.done.has(t)).length;
    this.clock = g.time(g.now());
    const shapes = [{ text: this.clock, at: [560, 20], size: 20, align: 'right', light: 4 }];
    if (this.calm) {
      const long = widthOf(name, 24) > 328;
      shapes.push({ circle: [108, 138, 88], line: 15, width: 8 }, { icon: 'check', at: [108, 140], size: 84, width: 8, light: 15 },
        { text: w.all, at: [232, long ? 94 : 104], size: 36, bold: true }, { text: name, at: [232, long ? 150 : 146], size: 24, light: 4, room: 328, lines: 2 }, { text: w.again, at: [232, long ? 204 : 182], size: 20, light: 4, room: 328 });
      return g.draw({ shapes, bottom: w.list, words: `${name}\n${w.all}\n${w.again}` });
    }
    if (many > 1 || name !== ITEMS[0]) shapes.push({ text: name, at: [16, 54], size: 24, light: 4, room: 484 });
    if (many > 1) shapes.push({ text: `${ticked}/${many}`, at: [560, 54], size: 24, bold: true, align: 'right', light: 15 });
    // the lines round the chosen one, in places that stay the same while it moves
    const rows = Math.min(ROWS, many), from = Math.min(many - rows, Math.max(0, this.at - (this.at > (this.from ?? 0) + 1 ? 2 : 1))), first = MIDDLE - ((rows - 1) * STEP) / 2;
    this.from = from;
    const tall = widthOf(ITEMS[this.at], 24) > ROOM, small = ITEMS.some((t) => widthOf(t, 24) > ROOM) ? 20 : 24;
    // two lines for a long one: the others make room for it
    const yOf = (n) => first + (n - from) * STEP + (!tall ? 0 : n === this.at ? -4 : n < this.at ? -10 : 4);
    ITEMS.slice(from, from + rows).forEach((item, i) => {
      const me = from + i === this.at, y = yOf(from + i), half = me ? 14 : 11, light = me ? 15 : 4, large = widthOf(item, 36) <= ROOM;
      shapes.push({ box: [30 - half, y - half, 2 * half, 2 * half], round: 5, line: light, width: 3 });
      if (this.done.has(item)) shapes.push({ icon: 'check', at: [30, y], size: me ? 22 : 17, width: 3, light });
      shapes.push(me ? { text: item, at: [TEXT, y], size: large ? 36 : 24, bold: true, room: ROOM, lines: large ? 1 : 2 } : { text: item, at: [TEXT, y], size: small, light, room: ROOM });
    });
    if (from) shapes.push({ icon: 'up', at: [553, yOf(from)], size: 16, light: 4 });
    if (from + rows < many) shapes.push({ icon: 'down', at: [553, yOf(from + rows - 1)], size: 16, light: 4 });
    const item = ITEMS[this.at], has = this.done.has(item);
    g.draw({ shapes, bottom: [has ? w.untick : w.tick, ...(many > 1 ? [w.move] : [])].join('   '), words: `${name}\n${fillIn(w.of, ticked, many)}\n${has ? w.isDone : w.now}${item}` });
  },
});
