// Does a line the model wrote about a passage keep to the numbers in it? "Three months", "3 months"
// and "三个月" are the same; "10 p.m." is "22:00"; "€1.250", "1,250.00" and "1250" are one sum.
// This catches a number the model made up. It does not catch a right number in a wrong sentence.
const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ORDER = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, fifteenth: 15, twentieth: 20, thirtieth: 30 };
const HAN = { 零: 0, '〇': 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, BIG = { 十: 10, 百: 100, 千: 1000 };
const word = (o) => Object.keys(o).join('|');
const SMALL = `(?:(?:${word(TENS)})(?:[ -](?:${word(ORDER)}|${word(ONES)}))?|${word(ORDER)}|${word(ONES)})`;
const ENGLISH = new RegExp(`\\b${SMALL}(?:[ -](?:hundred|thousand)(?:(?: and)? ${SMALL}(?:[ -]hundred(?:(?: and)? ${SMALL})?)?)?)?\\b`, 'gi');
const UNIT = /^[\s-]*(?:个|個)?\s*(?:(?:working|business|calendar|full)\s)?(minutes?|hours?|days?|weeks?|months?|years?|分钟|分鐘|小时|小時|天|日|周|週|星期|月|年)/i;
const UNITS = { 分钟: 'minute', 分鐘: 'minute', 小时: 'hour', 小時: 'hour', 天: 'day', 日: 'day', 周: 'week', 週: 'week', 星期: 'week', 月: 'month', 年: 'year' };

function english(text) {
  let all = 0, now = 0;
  for (const w of text.toLowerCase().split(/[\s-]+/)) {
    if (w === 'hundred') now = (now || 1) * 100;
    else if (w === 'thousand') { all += (now || 1) * 1000; now = 0; } else now += ONES[w] ?? TENS[w] ?? ORDER[w] ?? 0;
  }
  return all + now;
}
function chinese(text) {
  if (!/[十百千万萬]/.test(text)) return Number([...text].map((c) => HAN[c] ?? c).join(''));           // 二〇二七
  let all = 0, part = 0, digit = null;
  for (const c of text.match(/\d+|./gu)) {
    if (c in HAN) digit = HAN[c]; else if (/\d/.test(c)) digit = Number(c);
    else if (c in BIG) { part += (digit ?? 1) * BIG[c]; digit = null; } else { all = (all + part + (digit ?? 0)) * 10000; part = 0; digit = null; }
  }
  return all + part + (digit ?? 0);
}
/** What digits may stand for: 1.250 is 1250 or 1.25. */
function digits(s) {
  const out = [];
  if (/^\d{1,3}(?:([.,])\d{3})(?:\1\d{3})*(?:(?!\1)[.,]\d{1,2})?$/.test(s)) { const m = s.match(/^(.*?)(?:([.,])(\d{1,2}))?$/), whole = m[1].replace(/[.,]/g, ''); out.push(Number(m[3] ? `${whole}.${m[3]}` : whole)); }
  if (/^\d+(?:[.,]\d+)?$/.test(s)) out.push(Number(s.replace(',', '.')));
  return out.length ? out : (s.match(/\d+/g) ?? []).map(Number);
}
/** The numbers in a text: [{ is: [values], time?: ['22:00'], unit }]. */
function numbersOf(text) {
  const out = [];
  let rest = text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, ' ').normalize('NFKC');
  const take = (pattern, read) => { rest = rest.replace(pattern, (...m) => { const at = m.findLast((x) => typeof x === 'number'), n = read(...m); if (!n) return m[0]; const unit = rest.slice(at + m[0].length).match(UNIT)?.[1].toLowerCase(); out.push({ unit: unit ? UNITS[unit] ?? unit.replace(/s$/, '') : '', ...n }); return ' '.repeat(m[0].length); }); };
  const clock = (h, m) => `${h % 24}:${m ?? '00'}`;
  take(/\b(\d{1,2})(?:[:.](\d{2}))?\s*([ap])\.?\s?m\b\.?/gi, (_, h, m, half) => ({ is: [], hour: Number(h), time: [clock((Number(h) % 12) + (half.toLowerCase() === 'p' ? 12 : 0), m)] }));
  take(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => ({ is: [], hour: Number(h), time: Number(h) < 13 ? [clock(Number(h), m), clock(Number(h) + 12, m)] : [clock(Number(h), m)] }));
  take(/\d+(?:[.,]\d+)*(?![\d十百千万萬])/g, (s) => ({ is: digits(s) }));
  take(ENGLISH, (s) => ({ is: [english(s)], word: s.toLowerCase() }));
  take(/[\d零〇一二两兩三四五六七八九十百千万萬]+/gu, (s) => ({ is: [chinese(s)], word: s }));
  // "one of the parties", 一方: not a count, unless a length of time follows
  return out.filter((n) => !(n.word && /^(?:one|first|second|一|万|萬|千|百)$/.test(n.word) && !n.unit));
}

/** Is every number of this line in the text it is about? */
export function numbersAgree(line, source) {
  const there = numbersOf(source), plain = (n) => n.is.map((v) => ({ v, unit: n.unit }));
  const has = there.flatMap(plain);
  for (const { v, unit } of [...has]) { if (unit === 'day' && v % 7 === 0) has.push({ v: v / 7, unit: 'week' }); if (unit === 'week') has.push({ v: v * 7, unit: 'day' }); }
  const raw = new Set(numbersOf(source.replace(/\b(?:one|first|second)\b/gi, (w) => ({ one: '1', first: '1', second: '2' })[w.toLowerCase()])).flatMap((n) => n.is));
  return numbersOf(line).every((n) => {
    if (n.time) return there.some((t) => t.time?.some((x) => n.time.includes(x))) || has.some((h) => h.v === n.hour && !h.unit);
    if (n.is.some((v) => has.some((h) => h.v === v && (!h.unit || !n.unit || h.unit === n.unit)))) return true;
    if (!n.unit && n.is.some((v) => there.some((t) => t.hour === v))) return true;            // "after 10" for "10 p.m."
    return n.is.some((v) => raw.has(v) && !has.some((h) => h.v === v));
  });
}
