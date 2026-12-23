const FIELDS = {};
// The days until a day. It is only looked at. Below stands the way there: a tall mark for each week and a short one for
// each day that is left over, ending at a flag. The marks nearest to today go first, so the way grows shorter.
const WORDS = {
  en: { toGo: ['day to go', 'days to go'], ago: ['day ago', 'days ago'], today: 'Today', weeks: ['1 week', '{n} weeks'], days: ['1 day', '{n} days'], and: ' and ' },
  zh: { toGo: ['天后', '天后'], ago: ['天前', '天前'], today: '就是今天', weeks: ['1周', '{n}周'], days: ['1天', '{n}天'], and: '零', week: '星期', dayNames: '日一二三四五六' },
  'zh-Hant': { toGo: ['天後', '天後'], ago: ['天前', '天前'], today: '就是今天', weeks: ['1週', '{n}週'], days: ['1天', '{n}天'], and: '零', week: '星期', dayNames: '日一二三四五六' },
};
const ROOM = 544, MOST_WEEKS = 53;
const wide = (c) => (/[\u2e80-\u9fff\uff00-\uffef]/.test(c) ? 1 : /[MWmw@%]/.test(c) ? 0.9 : /[A-Z]/.test(c) ? 0.68 : /[ iljtfrI.,:;'!|()]/.test(c) ? 0.34 : 0.57);
const lengthOf = (s, size) => [...s].reduce((n, c) => n + wide(c), 0) * size;
const digits = (s, size) => [...s].reduce((n, c) => n + (c === ',' ? 0.3 : c === '1' ? 0.6 : 0.66), 0) * size;

// Days are counted on the calendar: as UTC days they all have 24 hours, also where a clock is put forward.
const number = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400000);
/** 29 February is kept on the 28th in a year without one. */
const inYear = (y) => [y, FIELDS.month, Math.min(FIELDS.day, new Date(Date.UTC(y, FIELDS.month, 0)).getUTCDate())];
function target(now) {
  const today = number(now.getFullYear(), now.getMonth() + 1, now.getDate());
  let y = FIELDS.year;
  // 29 February carries the next leap year in its fields, and comes round every year all the same
  if (FIELDS.yearly) { y = FIELDS.month === 2 && FIELDS.day === 29 ? now.getFullYear() : Math.max(y, now.getFullYear()); if (number(...inYear(y)) < today) y++; }
  return { on: inYear(y), left: number(...inYear(y)) - today };
}

app({
  start(g) { this.w = WORDS[g.lang] ?? WORDS.en; this.draw(g); },
  tick(g) { if (this.key !== this.keyOf(g)) this.draw(g); },
  keyOf: (g) => `${g.now().toDateString()} ${g.time(g.now())}`,
  date(g, [y, m, d], left) {
    const w = this.w, on = new Date(Date.UTC(y, m - 1, d, 12)), year = y !== g.now().getFullYear() && (left < 0 || left > 300);
    if (w.week) return `${year ? `${y}年` : ''}${m}月${d}日 ${w.week}${w.dayNames[on.getUTCDay()]}`;
    return on.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  },
  draw(g) {
    this.key = this.keyOf(g);
    const w = this.w, { on, left } = target(g.now()), name = String(FIELDS.name ?? ''), date = this.date(g, on, left), n = Math.abs(left);
    const many = (pair, v) => pair[v === 1 ? 0 : 1].replace('{n}', v), unit = many(left < 0 ? w.ago : w.toGo, n);
    const count = w.week ? String(n) : n.toLocaleString('en-US'), large = lengthOf(name, 36) <= ROOM * 0.96;
    const beside = 16 + digits(count, 96) + 14;
    const shapes = [{ text: g.time(g.now()), at: [560, 20], size: 20, align: 'right', light: 4 }];
    if (left === 0) shapes.push({ text: w.today, at: [16, 84], size: 96, bold: true, light: 15, room: 420 }, { icon: 'flag', at: [508, 84], size: 96, light: 15, width: 6 });
    else shapes.push({ text: count, at: [16, 84], size: 96, bold: true, light: 15 }, { text: unit, at: [beside, 102], size: 36, light: 15, room: 560 - beside });
    shapes.push({ text: name, at: [16, 160], size: large ? 36 : 24, bold: true, light: 15, room: ROOM, lines: large ? 1 : 2 });

    const weeks = Math.floor(left / 7), days = left % 7, way = left > 0 && weeks <= MOST_WEEKS;
    if (way) {
      shapes.push({ icon: 'flag', at: [548, 235], size: 28, light: 15 });
      for (let i = 0; i < weeks + days; i++) { const x = 526 - i * 8.7, tall = i < weeks; shapes.push({ path: [x, tall ? 226 : 238, x, 246], line: 4, width: 3 }); }
    }
    const inWeeks = way && weeks ? [many(w.weeks, weeks), ...(days ? [many(w.days, days)] : [])].join(w.and) : '';
    // the strokes are said in words too, beside the date
    const under = inWeeks && lengthOf(`${date}   ${inWeeks}`, 24) <= ROOM ? `${date}   ${inWeeks}` : date;
    shapes.push({ text: under, at: [16, 199], size: 24, light: 4, room: ROOM });
    g.draw({ shapes, words: `${name}: ${left === 0 ? w.today : `${count}${w.week ? '' : ' '}${unit}`}\n${date}${inWeeks ? `, ${inWeeks}` : ''}` });
  },
});
