// What a draft says that the person did not: numbers, times, days and months, in English and Chinese. A model
// that writes a short message likes to add a time or a date, and the wearer is told before the tap.
// By wording alone, no model. The same fact in other words ("quarter to eight", 7:45) is no invention.

const DAYS = 'monday tuesday wednesday thursday friday saturday sunday'.split(' '), MONTHS = 'january february march april may june july august september october november december'.split(' ');
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const NTH = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const BIG = { hundred: 100, thousand: 1e3, k: 1e3, million: 1e6, 百: 100, 千: 1e3, 万: 1e4, 萬: 1e4, 亿: 1e8, 億: 1e8 };
const NEAR = { today: '今天', tonight: '今晚', tomorrow: '明天', yesterday: '昨天' }, ZH = '零一二三四五六七八九';

const ONE = `(?:(?:${TENS.join('|')})(?:[- ](?:${ONES.slice(1, 10).join('|')}))?\\b|(?:${ONES.join('|')})\\b)`;
const SCALE = '(?:hundred|thousand|million)\\b', WORDS = `(?:(?:an?|${ONE})[- ]${SCALE}(?:[- ]${SCALE})*(?: (?:and )?${ONE}(?:[- ]${SCALE})*)*|${ONE})`;
const HOUR = `(?:\\d{1,2}(?![\\d:])|(?:${ONES.slice(1, 13).join('|')})\\b)`, APM = '(?:[ap]\\.m\\.|[ap]m\\b)';
const NUM = '[\\d零一二两兩三四五六七八九十]', ZNUM = '[零一二两兩三四五六七八九十百千万萬亿億]';

// Each kind of wording, the longer before the shorter it holds.
const PARTS = {
  clock: `(?<ch>\\d{1,2})(?:[:：](?<cm>\\d{2})(?:\\s?(?<ca>${APM}))?|\\.(?<dm>\\d{2})\\s?(?<da>${APM})|\\s?(?<ha>${APM}))`,
  past: `(?<!\\b(?:from|between) )\\b(?:(?<pm>(?:a )?quarter|half|five|ten|twenty(?:[- ]five)?|5|10|20|25)(?: minutes)? (?<dir>past|after|to|before) (?<ph>${HOUR})|half (?<hh>${HOUR}))`,
  spoken: `\\b(?<sh>${ONES.slice(1, 13).join('|')})[- ](?<sm>fifteen|thirty|forty[- ]five)\\b`,
  oclock: `\\b(?<oh>${HOUR}) ?o['’]clock`,
  noon: '\\b(?<noon>noon|midday|midnight)\\b|(?<zhnoon>中午|正午|午夜)',
  span: '(?<half>\\bhalf an hour\\b|半个?(?:小时|小時|钟头|鐘頭))|(?<quarter>\\b(?:a )?quarter of an hour\\b|一刻钟|一刻鐘)',
  dozen: `\\b(?<dz>half a|an?|\\d+|${ONE}) dozen\\b`,
  some: '\\b(?<couple>a couple)\\b|\\b(?<single>an? (?:minute|hour|day|week|month|year))\\b',
  diff: `差(?<lm>一刻|${NUM}+分?)(?<lh>${NUM}+)[点點]`,
  zhTime: `(?<zh>${NUM}+)[点點](?:(?<zm>半|[一三]刻|差一刻|零?${NUM}+分(?!之)|[二三四五]?十[一二三四五六七八九]?|\\d{2})|钟|鐘)?`,
  zhDay: '(?<![\\d一二两三四五六七八九十])(?:星期|礼拜|禮拜|周|週)(?<wd>[一二三四五六日天])',
  zhDate: `(?<dn>\\d+|${ZNUM}+)(?<unit>月|号|號|日)`,
  near: '(?<zhnear>今天|今晚|明天|后天|後天|昨天)',
  digits: `(?<num>\\d+(?:,\\d{3})+|\\d+(?:\\.\\d+)?)(?:(?<th>st|nd|rd|th)\\b|\\s?(?<big>(?:hundred|thousand|million|k)\\b|[百千万萬亿億]))?`,
  names: `\\b(?:(?<day>${DAYS.join('|')})s?|(?<month>${MONTHS.join('|')})|(?<rel>today|tonight|tomorrow|yesterday))\\b`,
  nth: `\\b(?<nth>(?:(?:twenty|thirty)[- ])?(?:${NTH.slice(0, 9).join('|')})|${NTH.slice(9).join('|')}|thirtieth)\\b`,
  words: `\\b(?<words>${WORDS})`,
  zhNum: `(?<ord>第)?(?<zw>${ZNUM}+)`,
};
const COUNTED = /^(?:个|個|人|位|天|块|塊|元|分钟|分鐘|小时|小時|年|岁|歲|次|张|張|本|件|周|週)/u;
const FACTS = new RegExp(Object.values(PARTS).join('|'), 'giu');

/** 二十三 -> 23, 三百五 -> 350, 两万五 -> 25000 */
function zhNumber(t) {
  if (/^\d+$/.test(t)) return Number(t);
  let all = 0, part = 0, one = 0, last = 1, zero = false;
  for (const c of t.replace(/[两兩]/gu, '二')) {
    const big = c === '十' ? 10 : BIG[c];
    if (!big) { if (c === '零') zero = true; one = /\d/.test(c) ? one * 10 + Number(c) : ZH.indexOf(c); continue; }
    if (big >= 1e4) { all += (part + one || 1) * big; part = 0; } else part += (one || 1) * big;
    one = 0; last = big; zero = false;
  }
  return all + part + one * (last >= 100 && !zero ? last / 10 : 1);
}
/** "three hundred and fifty" -> 350, "twenty-third" -> 23 */
function enNumber(text) {
  let all = 0, part = 0;
  for (const w of String(text).toLowerCase().split(/[- ,]+/)) {
    if (/^\d+$/.test(w)) part += Number(w);
    else if (w === 'hundred') part = (part || 1) * 100;
    else if (BIG[w]) { all += (part || 1) * BIG[w]; part = 0; }
    else part += Math.max(0, ONES.indexOf(w), NTH.indexOf(w) + 1, TENS.indexOf(w) < 0 ? 0 : TENS.indexOf(w) * 10 + 20, w === 'thirtieth' ? 30 : 0);
  }
  return all + part;
}

/** The facts in a text, the same in both languages: [{ shown, is: ['day 1'] }], or a time { h, m, half } with the numbers
 *  it names as written. sure: false for a word that is often none ("one", 一). */
function factsIn(text) {
  const all = [];
  for (const match of String(text).matchAll(FACTS)) {
    const g = match.groups, shown = match[0], before = text.slice(0, match.index);
    const put = (is, sure = true) => all.push({ shown, is, sure }), number = (n, sure) => put([`number ${n}`], sure);
    const time = (h, m, names, half, sure = true) => {
      half ||= /(?:下午|晚上|傍晚|今晚)$/u.test(before) || h > 12 ? 'pm' : /(?:上午|早上|早晨|凌晨)$/u.test(before) || h === 0 ? 'am' : '';
      all.push({ shown, sure, time: { h: h % 12, m, half: half[0]?.toLowerCase() ?? '' }, is: names.map((n) => `number ${n}`) });
    };
    const hourOf = (t) => (/^\d/.test(t) ? Number(t) : enNumber(t));
    if (g.ch) { const h = Number(g.ch), m = Number(g.cm ?? g.dm ?? 0); time(h, m, m ? [h, m] : [h], g.ca ?? g.da ?? g.ha); }
    else if (g.ph || g.hh) {
      const h = hourOf(g.ph ?? g.hh), by = g.hh || /half/i.test(g.pm) ? 30 : /quarter/i.test(g.pm) ? 15 : hourOf(g.pm), back = /^(?:to|before)$/i.test(g.dir ?? '');
      time(back ? (h + 11) % 12 : h, back ? 60 - by : by, /^(?:[\d]|five|ten|twenty)/i.test(g.pm ?? '') ? [by, h] : [h]);
    }
    else if (g.sh) { const h = enNumber(g.sh), m = enNumber(g.sm); time(h, m, [h, m]); }
    else if (g.oh) time(hourOf(g.oh), 0, [hourOf(g.oh)]);
    else if (g.noon) { const night = /midnight/i.test(g.noon); time(12, 0, night ? [12, 0] : [12], night ? 'am' : 'pm'); }
    else if (g.zhnoon) time(12, 0, [12], g.zhnoon === '午夜' ? 'am' : 'pm', false);
    else if (g.half) put(['number 30']);
    else if (g.quarter) put(['number 15']);
    else if (g.dz) number(/^half/i.test(g.dz) ? 6 : 12 * (/^an?$/i.test(g.dz) ? 1 : hourOf(g.dz)));
    else if (g.couple) number(2, false);
    else if (g.single) number(1, false);
    else if (g.lh) { const h = zhNumber(g.lh), m = g.lm === '一刻' ? 15 : zhNumber(g.lm.replace('分', '')); time((h + 11) % 12, 60 - m, [h]); }
    else if (g.zh) {
      const h = zhNumber(g.zh), zm = g.zm ?? '', sure = !(shown === '一点' || shown === '一點' || shown === '一日') || /[午上晨]$/u.test(before);      // 早一点 is not one o'clock
      const m = zm === '半' ? 30 : zm === '一刻' ? 15 : zm === '三刻' ? 45 : zm === '差一刻' ? 45 : zm ? zhNumber(zm.replace('分', '')) : 0;
      time(zm === '差一刻' ? (h + 11) % 12 : h, m, /刻/u.test(zm) || zm === '半' || !m ? [h] : [h, m], '', sure);
    }
    else if (g.wd) put([`day ${Math.min(6, '一二三四五六日天'.indexOf(g.wd))}`]);
    else if (g.dn) put([`${g.unit === '月' ? 'month' : 'number'} ${zhNumber(g.dn)}`], shown !== '一日');
    else if (g.zhnear) put([`near ${g.zhnear.replace('後', '后')}`]);
    else if (g.num) number(Number(g.num.replace(/,/g, '')) * (BIG[g.big?.toLowerCase()] ?? 1));
    else if (g.day) put([`day ${DAYS.indexOf(g.day.toLowerCase())}`]);
    else if (g.month) put([`month ${MONTHS.indexOf(g.month.toLowerCase()) + 1}`], g.month.toLowerCase() !== 'may');
    else if (g.rel) put([`near ${NEAR[g.rel.toLowerCase()]}`]);
    else if (g.nth) number(enNumber(g.nth), !/^(?:first|second)$/i.test(g.nth));
    else if (g.words) number(enNumber(g.words), !/^(?:zero|one|an? million)$/i.test(g.words));
    else {      // 一下, 万一, 千万 and 十分 are no numbers: a Chinese one counts when something is counted, or it is a large one
      const n = zhNumber(g.zw);
      number(n, n > 1 && (COUNTED.test(text.slice(match.index + shown.length)) || Boolean(g.ord) || (n >= 100 && /^[一二两兩三四五六七八九]/u.test(g.zw))));
    }
  }
  return all;
}
/** Numbers, times, days and months that stand in the text and not in what the person said, in either language: a model's own invention. */
export function invented(words, text) {
  const before = factsIn(String(words)), said = new Set(before.flatMap((f) => f.is)), times = before.flatMap((f) => f.time ?? []);
  if (/\bday after tomorrow\b/i.test(words)) said.add('near 后天');
  const known = (f) => {
    if (f.time && f.is.length > 1 && f.is.every((is) => said.has(is))) return true;     // "five to eight people"
    if (!f.time) return f.is.every((is) => said.has(is) || (is.startsWith('number ') && times.some((t) => !t.m && is === `number ${t.h || 12}`)));
    const { h, m, half } = f.time, same = times.filter((t) => t.h === h && t.m === m);
    if (same.length) return same.some((t) => !half || !t.half || t.half === half);
    return [h, h + 12].some((n) => said.has(`number ${n}`)) && (!m || said.has(`number ${m}`));
  };
  return [...new Set(factsIn(String(text)).filter((f) => f.sure && !known(f)).map((f) => f.shown))];
}
