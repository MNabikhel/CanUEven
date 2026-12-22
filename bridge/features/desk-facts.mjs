// What a draft says that the person did not: numbers, days and months, in English and Chinese. A model
// that writes a short message likes to add a time or a date, and the wearer is told before the tap.
// By wording alone, no model.

const DAYS = 'monday tuesday wednesday thursday friday saturday sunday'.split(' '), MONTHS = 'january february march april may june july august september october november december'.split(' ');
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }, NEAR = { today: '今天', tonight: '今晚', tomorrow: '明天', yesterday: '昨天' }, ZH = '零一二三四五六七八九';
const DIGITS = '[零一二两兩三四五六七八九十百]+', FACTS = new RegExp(`(\\d{1,2})[:：](\\d{2})|(?:星期|礼拜|禮拜|周|週)([一二三四五六日天])|(\\d+|${DIGITS})(月|号|號|日|点|點)|(今天|今晚|明天|后天|後天|昨天)|(\\d+(?:,\\d{3})+|\\d+(?:\\.\\d+)?)`
  + `|\\b(?:(${DAYS.join('|')})s?|(${MONTHS.join('|')})|(today|tonight|tomorrow|yesterday)|((?:${Object.keys(TENS).join('|')})(?:[- ](?:${ONES.slice(1, 10).join('|')}))?|${ONES.join('|')}))\\b|(${DIGITS})`, 'giu');
/** 二十三 -> 23 */
function zhNumber(t) {
  if (/^\d+$/.test(t)) return Number(t);
  let all = 0, one = 0;
  for (const c of t.replace(/[两兩]/gu, '二')) { if (c === '百' || c === '十') { all += (one || 1) * (c === '百' ? 100 : 10); one = 0; } else one = ZH.indexOf(c); }
  return all + one;
}
const enNumber = (t) => { const [a, b] = t.toLowerCase().split(/[- ]/); return (TENS[a] ?? ONES.indexOf(a)) + (b ? ONES.indexOf(b) : 0); };
/** The facts in a text, the same in both languages: [{ shown, is: ['day 1'] }]. sure: false for a word that is often none ("one", 一). */
function factsIn(text) {
  const all = [];
  for (const m of String(text).matchAll(FACTS)) {
    const [shown, hour, minute, zhDay, zhCount, unit, zhNear, number, day, month, near, word, zhWord] = m, put = (is, sure = true) => all.push({ shown, is, sure });
    if (hour) put([`number ${Number(hour)}`, ...(Number(minute) ? [`minute ${Number(minute)}`] : [])]);
    else if (zhDay) put([`day ${Math.min(6, '一二三四五六日天'.indexOf(zhDay))}`]);
    else if (zhCount) put([`${unit === '月' ? 'month' : 'number'} ${zhNumber(zhCount)}`], !/^一[点點日]$/u.test(shown) || /[午上晨]$/u.test(text.slice(0, m.index)));      // 早一点 is not one o'clock
    else if (zhNear) put([`near ${zhNear.replace('後', '后')}`]);
    else if (number) put([`number ${Number(number.replace(/,/g, ''))}`]);
    else if (day) put([`day ${DAYS.indexOf(day.toLowerCase())}`]);
    else if (month) put([`month ${MONTHS.indexOf(month.toLowerCase()) + 1}`], month.toLowerCase() !== 'may');
    else if (near) put([`near ${NEAR[near.toLowerCase()]}`]);
    else if (word) put([`number ${enNumber(word)}`], !/^(?:zero|one)$/i.test(word));
    else put([`number ${zhNumber(zhWord)}`], false);
  }
  return all;
}
/** Numbers, days and months that stand in the text and not in what the person said, in either language: a model's own invention. */
export function invented(words, text) {
  const said = new Set(factsIn(words).flatMap((f) => f.is)), was = String(words);
  if (/\bhalf\b|半/i.test(was)) said.add('minute 30');
  if (/\bquarter\b|刻/i.test(was)) { said.add('minute 15'); said.add('minute 45'); }
  if (/\bday after tomorrow\b/i.test(was)) said.add('near 后天');
  const known = (is) => { const [kind, n] = is.split(' '); return said.has(is) || (kind === 'minute' && said.has(`number ${n}`)) || (kind === 'number' && ((n > 12 && n < 24 && said.has(`number ${n - 12}`)) || (n > 0 && n < 12 && said.has(`number ${Number(n) + 12}`)))); };
  return [...new Set(factsIn(text).filter((f) => f.sure && !f.is.every(known)).map((f) => f.shown))];
}
