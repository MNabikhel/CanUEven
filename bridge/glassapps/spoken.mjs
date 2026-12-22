// What was said, taken apart: g.parts(said). Every app that listens needs the numbers in a sentence, and each model
// wrote its own reader for them, with faults of its own (一打, a dozen, was 1; "no, six hundred" was added on top). In English and Chinese.
//
// parts('No, twelve euros fifty for lunch') -> { numbers: [12.5], units: ['money'], money: 12.5, minutes: null, times: [], words: 'lunch', instead: true }
const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const LARGE = { hundred: 100, thousand: 1000, million: 1e6 };
const ZH = { 〇: 0, 零: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, STEP = { 十: 10, 百: 100, 千: 1000 };
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const N = '-?\\d+(?:\\.\\d+)?', MONEY = '(?:euros?|dollars?|pounds?|bucks|quid|francs?|yuan|usd|eur|gbp|[€$£¥]|块钱|塊錢|块|塊|元|欧元|歐元|美元)';
const round = (n) => Math.round(n * 1e6) / 1e6;

/** Chinese number words as a number: 三百零五, 一百二 (120), 两万三 (23000), 1.2万. */
function readZh(s) {
  if (s.length > 1 && [...s].every((c) => c in ZH || /\d/.test(c))) return Number([...s].map((c) => ZH[c] ?? c).join(''));      // 二〇二六: one digit after another
  let all = 0, part = 0, digit = null, last = 0, run = '';
  const take = () => { if (run) { digit = Number(run); run = ''; } };
  for (const c of s) {
    if (/[\d.]/.test(c)) { run += c; continue; }
    take();
    if (c in ZH) { digit = ZH[c]; if (digit === 0) last = 1; }
    else if (c in STEP) { part += (digit ?? 1) * STEP[c]; digit = null; last = STEP[c]; }
    else if (c === '万' || c === '萬') { all += (part + (digit ?? 0) || 1) * 10000; part = 0; digit = null; last = 10000; }
  }
  take();
  return all + part + (digit === null ? 0 : last >= 100 && digit < 10 ? digit * last / 10 : digit);
}
function chinese(s, hide) {
  const n = '[\\d.]*[〇零一二两兩三四五六七八九十百千万萬]+(?:[\\d.]+[十百千万萬]|(?<=[万萬])\\d(?![\\d.个個公]))?';
  return s
    // words with a number in them that count nothing
    .replace(/[内內外][三四六八]角|[三四六八]角(?=[螺形扳头頭尺板铁鐵钢鋼])|清零|归零|歸零|[〇零一二两兩三四五六七八九十百\d]+[号號]|(?:周|週|星期|礼拜|禮拜)[一二三四五六日天\d]|第[一二三四五六七八九十\d]+|[一二三四五六七八九十\d]+月[一二三四五六七八九十\d]*[日号號]?|(?<![十百千万萬零〇二两兩三四五六七八九点點\d])一(?=[些下起直定般样樣共边邊旦切])|(?<![十百千万萬零〇二两兩三四五六七八九点點\d])一(?=[点點](?:都|也|儿|兒|东西|東西|钱|錢))|(?<![十百千万萬零〇二两兩三四五六七八九点點\d])(?<!下午|上午|早上|早晨|晚上|凌晨|中午)一(?=[点點])(?![点點][到至]|[点點][^\\s，。,点]*[分半钟鐘])|(?:万|萬)一|千万别|[几幾][十百千万萬]*/g, hide)
    .replace(/半打/g, ' 6 ')
    .replace(new RegExp(`(${n}|\\d+)[点點](?=(?:半|整|钟|鐘|一刻|三刻|[〇零一二三四五六七八九十\\d]+分|[零〇][一二三四五六七八九]|[二三四五]?十[一二三四五六七八九]?|\\d{2})|$|[^〇零一二三四五六七八九\\d])(半|整|钟|鐘|一刻|三刻|[〇零一二三四五六七八九十\\d]+分?)?`, 'g'), (all, h, m) => {
      const min = !m || /整|钟|鐘/.test(m) ? 0 : m === '半' ? 30 : m === '一刻' ? 15 : m === '三刻' ? 45 : readZh(m.replace(/分/, '')), hour = readZh(h);
      return hour <= 24 && min < 60 ? ` ${hour}:${String(min).padStart(2, '0')} ` : all;
    })
    .replace(new RegExp(`(${n}|\\d+)[点點]([〇零一二三四五六七八九\\d]+)`, 'g'), (_, a, b) => ` ${readZh(a)}.${[...b].map((c) => ZH[c] ?? c).join('')} `)
    .replace(new RegExp(n, 'g'), (w) => (/^[.]*$/.test(w) ? w : ` ${round(readZh(w))} `))
    .replace(/ +(?=[:.]\d)/g, '')
    .replace(/(\d+) *打(?![球电電開开扫掃印字算折工车車卡针針])/g, (_, d) => ` ${d * 12} `)
    .replace(/(\d) *[个個]半 *(?=小时|小時|钟头|鐘頭)/g, '$1.5 ').replace(/半[个個]?(?=小时|小時|钟头|鐘頭)/g, ' 0.5 ')
    .replace(/(\d) *([个個只件箱盒瓶杯包袋张張本份条條块塊斤公斤次组組页頁位]|公里)半/g, '$1.5 $2').replace(/半(?=[个個只件箱盒瓶杯包袋份斤])/g, ' 0.5 ')
    .replace(/(\d) *(?:个|個)?(?:小时|小時|钟头|鐘頭)(半)?/g, (_, d, half) => `${d}${half ? ' h 30 min ' : ' h '}`).replace(/(\d) *(?:分钟|分鐘|分(?![之数數钱錢]))/g, '$1 min ').replace(/(\d) *(?:秒钟|秒鐘|秒)/g, '$1 sec ')
    .replace(/[负負](?= *\d)|(?:减|減)(?:掉|去|少)?(?= *\d)/g, ' minus ').replace(/加上?(?= *\d)/g, ', ');
}
/** English number words as digits. */
function english(s) {
  s = s.replace(/\bhalf a (million|thousand|grand)\b/g, (_, w) => (w === 'million' ? '500000' : '500')).replace(/\ba grand\b(?! (?:piano|total|day|old))/g, '1000').replace(/\ba half dozen\b/g, '6');
  const out = [], list = s.replace(/(?<=[a-z])-(?=[a-z])/g, ' ').match(/\d+(?:[.,:]\d+)*|[\p{L}']+|\s+|[^\s\p{L}\d]/gu) ?? [];
  const next = (i) => { for (let k = i + 1; k < list.length; k++) if (list[k].trim()) return [list[k], k]; return ['', list.length]; };
  for (let i = 0; i < list.length; i++) {
    let w = list[i];
    const before = out.join('').trimEnd().match(/[\p{L}']+$/u)?.[0] ?? '';
    const isNumber = (x) => x in ONES || x in TENS || /^\d+(?:\.\d+)?$/.test(x);
    if (!(isNumber(w) || w in LARGE) || (w === 'one' && (/^(?:this|that|which|the|no|another|every|each|any|last|next)$/.test(before) || /^(?:came|is|was|said|got|has|did|didn't|back)$/.test(next(i)[0])))) { out.push(w); continue; }
    let all = 0, part = w in LARGE ? 1 : 0, room = Infinity, at = i, seen = '';
    if (w in LARGE && before === 'a') while (out.length && out.at(-1) !== 'a') out.pop();
    if (w in LARGE && before === 'a') out.pop();
    for (;;) {
      if (w in LARGE) { if (LARGE[w] === 100) { part = (part || 1) * 100; room = 100; } else { all += (part || 1) * LARGE[w]; part = 0; room = 1000; } }
      else { const v = ONES[w] ?? TENS[w] ?? Number(w); part += v; room = w in TENS ? 10 : 0; }
      seen = w; i = at;
      let [then, k] = next(i);
      if (then === 'and' && (seen in LARGE)) { const [x, kk] = next(k); let j = kk, [y, jj] = next(j); while (y in ONES || y in TENS) { j = jj; [y, jj] = next(j); } if ((x in ONES || x in TENS) && !(LARGE[seen] >= 1000 && LARGE[y] >= LARGE[seen])) { then = x; k = kk; } }
      const v = ONES[then] ?? TENS[then] ?? (seen in LARGE && /^\d+$/.test(then) ? Number(then) : null);
      if ((then in LARGE && LARGE[then] > 100 ? true : then in LARGE && room !== 100) || (v !== null && v > 0 && v < room)) { w = then; at = k; continue; }
      break;
    }
    let value = String(round(all + part));
    const [dot, k] = next(i);
    if (dot === 'point') { let digits = '', j = k, [d, kk] = next(j); while (d in ONES && ONES[d] < 10 || /^\d+$/.test(d)) { digits += ONES[d] ?? d; j = kk; [d, kk] = next(j); } if (digits) { value += `.${digits}`; i = j; } }
    out.push(value);
  }
  return out.join('').replace(/\bpoint (\w+)/g, (all, d) => (d in ONES && ONES[d] < 10 ? `0.${ONES[d]}` : /^\d+$/.test(d) ? `0.${d}` : all))
    .replace(new RegExp(`(${N}) and (?:a )?half (1000|1000000)\\b`, 'g'), (_, d, m) => String((Number(d) + 0.5) * m)).replace(new RegExp(`(${N}) grand(?:(?: and)? (\\d{1,3})(?![\\d.]))?\\b`, 'g'), (_, d, more) => String(round(d * 1000 + Number(more ?? 0))))
    .replace(/\bhalf a dozen\b/g, '6').replace(new RegExp(`(${N}) dozen\\b`, 'g'), (_, d) => String(d * 12)).replace(/\b(?:a )?dozen\b/g, '12')
    .replace(new RegExp(`(${N}) and (?:a )?half\\b`, 'g'), (_, d) => String(Number(d) + 0.5)).replace(new RegExp(`(${N}) and a quarter\\b`, 'g'), (_, d) => String(Number(d) + 0.25));
}
function lengths(s) {
  let minutes = null;
  const add = (m) => { minutes = round((minutes ?? 0) + m); return ' \u0003 '; }, H = '(?:hours?|hrs?|h)\\b', M = '(?:minutes?|mins?|min|m)\\b';
  const left = s.replace(/\b(?:(?:3|a) quarters? of an hour|quarter of an hour|quarter hour)\b/g, (w) => (/^3/.test(w) ? '45 min' : '15 min')).replace(/\bhalf (?:an )?hour\b/g, '30 min').replace(/\ban hour and (?:a )?half\b/g, '90 min').replace(/\ban? hour\b/g, '1 h').replace(/\ba minute\b/g, '1 min')
    .replace(new RegExp(`(${N}) ?${H} and (?:a )?half\\b`, 'g'), (_, h) => `${h} h 30 min`)
    .replace(new RegExp(`(${N}) ?${H},?(?: and)? *(${N})(?: ?${M})?(?! *(?:sec|\\d|${H}))`, 'g'), (_, h, m) => add(h * 60 + Number(m)))
    .replace(new RegExp(`(${N}) ?${H}`, 'g'), (_, h) => add(h * 60)).replace(new RegExp(`(${N}) ?(?:minutes?|mins?|min)\\b`, 'g'), (_, m) => add(Number(m))).replace(new RegExp(`(${N}) ?(?:seconds?|secs?|sec)\\b`, 'g'), (_, x) => add(x / 60));
  return { left, minutes };
}
/** The times of day in it, each as the next moment that has it, the later end of "from 10 to 11:30" after the earlier one. */
function clockIn(s, now, past) {
  const found = [];
  const put = (re, get, loose = false) => { s = s.replace(re, (...a) => { const [h, m, part = ''] = get(a); if (Number(h) > 24 || Number(m) > 59) return a[0]; found.push({ h: Number(h) % 24, m: Number(m), part: part[0] ?? '', raw: loose ? a[0] : '' }); return ` \u0005${String.fromCharCode(0xe000 + found.length - 1)} `; }); };
  s = s.replace(/\b([ap])\.? ?m\b\.?/g, '$1m').replace(/(?<=\b(?:at|the|by|before|until|till|leaves?|goes) |^\s*)(1[0-2]|[1-9]) (?:oh|o) ([1-9])(?=\s*(?:[,.]|$|[ap]m\b|train\b|bus\b))|\b(1[0-2]|[1-9]) (?:oh|o) ([1-9])(?= ?[ap]m\b)|(?<=\b(?:at|by|leaves?|goes) )(1[0-2]|[1-9]) (?:oh|o) ([1-9])(?![\d.])/g, (_, a, b, c, d, e, f) => `${a ?? c ?? e}:0${b ?? d ?? f}`);
  put(/\b(1[0-2]|[1-9]) ([0-5]\d) ?(am|pm)\b/g, (a) => [a[1], a[2], a[3]]); put(/(?<=\bthe )(1[0-2]|[1-9]) ([0-5]\d)(?=\s*(?:train|bus|tram|flight|service)\b|\s*[,.]|\s*$)/g, (a) => [a[1], a[2]]);
  put(/\b(\d{1,2})[:.](\d{2}) ?(am|pm)\b/g, (a) => [a[1], a[2], a[3]]); put(/\b(\d{1,2}):(\d{2})\b/g, (a) => [a[1], a[2]]); put(/\b(\d{1,2}) ?(am|pm)\b/g, (a) => [a[1], 0, a[2]]);
  put(/\b(\d{1,2}) o'?clock\b/g, (a) => [a[1], 0]); put(/\b(half|quarter|\d{1,2})(?: minutes?)? past (\d{1,2})\b/g, (a) => [a[2], a[1] === 'half' ? 30 : a[1] === 'quarter' ? 15 : a[1]]);
  put(/\bquarter to (\d{1,2})\b/g, (a) => [a[1] - 1 || 12, 45]); put(/(?<=\b(?:at|by|until|till|before|after|is|it's|leaves?|goes) )(5|10|20|25) to (\d{1,2})\b/g, (a) => [a[2] - 1 || 12, 60 - a[1]]);
  put(/\bhalf (\d{1,2})\b/g, (a) => [a[1], 30]); put(/\b(?:noon|midday)\b|中午(?! *[\d\u0005])/g, () => [12, 0, 'pm']); put(/\bmidnight\b|(?:午夜|半夜)(?! *[\d\u0005])/g, () => [0, 0, 'am']);
  const UNIT = '(?! *(?:%|percent|kg|kilos?|euros?|dollars?|pounds?|[€$£]|km|min|\\d))';
  put(new RegExp(`(?<=\\b(?:at|by|until|till|before|after|leaves?|goes) )(\\d{1,2}) ([1-5]\\d)\\b${UNIT}`, 'g'), (a) => [a[1], a[2]]);
  put(/^\s*(\d{1,2}) ([1-5]\d)\s*$/, (a) => [a[1], a[2]], true);                          // "ten thirty", and nothing else
  put(/(?<=\bfrom )(\d{1,2})(?= (?:to|until|till) +(?:\u0005|\d{1,2}\b))|\b(\d{1,2})(?= *(?:to|until|till|到|至|-) *\u0005)/g, (a) => [a[1] ?? a[2], 0]);
  put(new RegExp(`(?<=\\u0005. *(?:to|until|till) )(\\d{1,2})\\b${UNIT}`, 'gu'), (a) => [a[1], 0]);
  if (!found.length) put(new RegExp(`(?<=\\b(?:at|by|until|till) )(\\d{1,2})\\b${UNIT}`, 'g'), (a) => [a[1], 0], true);
  const order = [...s.matchAll(/\u0005(.)/gu)].map((m) => found[m[1].charCodeAt(0) - 0xe000]);
  if (!order.length) return { left: s, plain: s, times: [] };
  const early = /\b(?:morning|a\.?m)\b|早上|早晨|上午|凌晨|清晨/.test(s), noon = /中午|\bafternoon\b/.test(s), late = noon || /\b(?:evening|tonight|night)\b|下午|晚上|傍晚|今晚|明晚/.test(s), tomorrow = /\btomorrow\b|明天|明早|明晚/.test(s);
  const d = new Date(now), times = [];
  // "from 2 to 4 pm": the half of the day holds for both
  for (const [i, { h, m, part: own }] of order.entries()) {
    const night = h < 5 && /晚上|今晚|明晚|\bat night\b/.test(s), part = own || (h > 12 ? '' : night ? 'a' : order.length > 1 && order[i + 1]?.part && h <= order[i + 1].h ? order[i + 1].part : early ? 'a' : late ? (h === 12 && !noon ? 'a' : 'p') : '');
    const at = (hour, more = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + more, hour, m).getTime(), sure = part ? (h % 12) + (part === 'p' ? 12 : 0) : h > 12 || h === 0 ? h : null, after = times[0] ?? now;
    if (past && !times.length) {
      const back = /\byesterday\b|昨[天晚]/.test(s) ? -1 : 0;
      times.push([back, back - 1].flatMap((day) => (sure === null ? [at(h % 12, day), at((h % 12) + 12, day)] : [at(sure, day)])).filter((t) => t <= now).sort((a, b) => b - a)[0]); continue;
    }
    if (tomorrow && !times.length) { times.push(at(sure ?? (h < 7 ? h + 12 : h), 1)); continue; }
    times.push([0, 1, 2].flatMap((day) => (sure === null ? [at(h % 12, day), at((h % 12) + 12, day)] : [at(sure, day)])).filter((t) => t > after).sort((a, b) => a - b)[0]);
  }
  // "3 sets of 5 at 20" can be a time or not: then it is a number as well
  const plain = s.replace(/\u0005(.)/gu, (_, c) => ` ${found[c.charCodeAt(0) - 0xe000].raw} `);
  return { plain, left: s.replace(/(?:\b(?:at|by|from|until|till|to) +|[到至] *)?\u0005./gu, ' ').replace(/\b(?:in the (?:morning|afternoon|evening)|tonight|at night)\b|早上|上午|下午|晚上|凌晨|傍晚|中午/g, ' '), times };
}
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
/** The day named in it, as that day at midnight: today, tomorrow, a weekday (the coming one, or the last one for what already
 *  happened), a day of a month. null when none is named. */
function dayIn(s, now, past) {
  const d = new Date(now), from = (more) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + more).getTime();
  const near = [[/大[后後]天/, 3], [/\bday before yesterday\b|前天/, -2], [/\bday after tomorrow\b|[后後]天/, 2], [/\btomorrow\b|明[天早晚]/, 1], [/\byesterday\b|昨[天晚]/, -1], [/\btoday\b|\btonight\b|今[天晚]/, 0]].find(([re]) => re.test(s));
  if (near) return from(near[1]);
  const month = s.match(new RegExp(`\\b(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)`)) ?? s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})\\b`)), zh = s.match(/(\d{1,2})月(\d{1,2})[日号號]/);
  if (month || zh) {
    const [name, n] = !month ? [] : /\d/.test(month[1]) ? [month[2], month[1]] : [month[1], month[2]], m = zh && !month ? zh[1] - 1 : MONTHS.indexOf(name.slice(0, 3)), day = Number(month ? n : zh[2]);
    const at = (year) => new Date(year, m, day).getTime();
    return past ? (at(d.getFullYear()) <= now ? at(d.getFullYear()) : at(d.getFullYear() - 1)) : at(d.getFullYear()) >= from(0) ? at(d.getFullYear()) : at(d.getFullYear() + 1);
  }
  const w = s.match(new RegExp(`\\b(next |last )?(${WEEK.join('|')})\\b`)), z = s.match(/([下上])?[个個]?(?<![一每两兩]|\d)(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])(?![次个個]|公里)/);
  if (!w && !z) return null;
  const want = w ? WEEK.indexOf(w[2]) : '日一二三四五六天'.indexOf(z[2]) % 7, which = w ? w[1]?.trim() : { 下: 'next', 上: 'last' }[z[1]];
  // 下周五 is the Friday of next week, which begins on Monday
  if (z?.[1]) return from((z[1] === '下' ? 7 : -7) - ((d.getDay() + 6) % 7) + ((want + 6) % 7));
  if (which === 'last' || (past && !which)) return from(-((d.getDay() - want + 7) % 7 || (which ? 7 : 0)));
  const ahead = (want - d.getDay() + 7) % 7;
  return from(which === 'next' && !ahead ? 7 : ahead);
}
const COUNTS = /^(?:people|persons?|guests?|人)$/;
/** What a number counts, from what stands behind it: 'money', 'kg', 'km', 'percent', or the word itself ("5 reps"), '' for none. */
function unitAfter(rest) {
  if (new RegExp(`^ ?${MONEY}(?![a-z])`).test(rest)) return 'money';
  if (/^ ?(?:kg|kilos?|kilograms?)\b|^ ?公斤/.test(rest)) return 'kg';
  if (/^ ?(?:km|kilomet(?:er|re)s?)\b|^ ?公里/.test(rest)) return 'km';
  if (/^ ?(?:%|percent\b)/.test(rest)) return 'percent';
  const w = rest.match(/^ ?([a-z]+)|^ ?([\u3400-\u9fff])/); return !w || /^(?:and|at|for|of|to|by|with|in|on|from|x|times|plus|not|a|an|per|each)$/.test(w[1] ?? '') ? '' : w[1] ?? w[2];
}
const EMPTY = /^(?:and|at|of|for|by|to|with|in|on|is|was|it's|plus|a|an|the|um+|uh+|er+|erm|please|about|around|roughly|x|times)\b\s*|\s*\b(?:and|at|of|for|by|to|with|in|on|is|was|plus|a|an|um+|uh+|er+|please|about|around|x|times)$/i;

export function parts(text, now = Date.now(), past = false) {
  const said = String(text ?? '').slice(0, 600).normalize('NFKC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().slice(0, 600);
  const FIX = /^(?:(?:um+|oh|sorry|wait)[, ]+)*(?:no(?=[,. ]+\S*(?:\d|one\b(?= ?(?:hundred|thousand|point|$))|two|three|four|five|six|seven|eight|nine|ten|twel|teen|ty|it|that|make|i |hundred|a ))|not that|wrong|actually|correction|i meant?|(?:change|correct|make) (?:it|that)(?: to)?|sorry|不对|不對|不是|错了|錯了|改成|改为|改為|应该是|應該是|更正)[,.，。、 ]*/i;
  let rest = said, instead = false;
  for (let m; (m = rest.match(FIX)) && m[0].length < rest.length + 1 && m[0]; rest = rest.slice(m[0].length)) instead = true;
  if (/(?:改成|改为|改為)/.test(rest)) { instead = true; rest = rest.replace(/(?:改成|改为|改為)/, ' '); }
  rest = rest.replace(/^是(?=[\d〇零一二两兩三四五六七八九十百千])/, '');
  // the same length and the same letters, so that words keep their capitals
  let s = ` ${rest} `.replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.').replace(/(\d)(k)\b/gi, '$1 thousand');
  const names = new Map(); s = s.replace(/[\p{L}']+/gu, (w) => { const l = w.toLowerCase(); if (l !== w && !names.has(l)) names.set(l, w); return l; });
  const day = dayIn(said.toLowerCase().replace(/[〇零一二两兩三四五六七八九十]+(?=[月日号號])/g, (w) => String(readZh(w))), now, past);
  // days of the month and years are no amounts, and neither is the 9 of a 9 volt battery
  const days = []; const hide = (w) => { days.push(w); return `\u0004${String.fromCharCode(0xe000 + days.length - 1)}`; };
  s = s.replace(new RegExp(`\\b${MONTH} \\d{1,2}(?:st|nd|rd|th)?\\b(?!:)|\\b\\d+(?:\\.\\d+)? ?(?:volts?|watts?)\\b|\\b\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTH}\\b|\\b\\d+(?:st|nd|rd|th)\\b`, 'g'), hide);
  s = /[\u3400-\u9fff]/.test(s) ? chinese(s, hide) : s; s = english(s).replace(/ +/g, ' ');
  if (instead) s = s.replace(new RegExp(`,? *(?:\\b(?:and )?not|不是) *${N}(?= *(?:[,.!。，]|$))`), ' ');                     // "no, 14, not 40"
  s = s.replace(new RegExp(`\\bminus (?=\\d)`, 'g'), '-').replace(new RegExp(`([€$£¥]) ?(${N})`, 'g'), '$2 $1').replace(new RegExp(`(\\d+) ?${MONEY}(?: and)? *(\\d{2})(?: ?cents?)?(?![\\d.:%]| ?(?:${MONEY}|min|h\\b|sec))`, 'g'), '$1.$2 euros').replace(/(\d+) ?[块塊] *(\d)(?!\d) *[毛角]?/g, '$1.$2 元').replace(new RegExp(`(?<![\\d.])(\\d{1,2}) ?cents?\\b`, 'g'), (_, c) => `${c / 100} euros`);
  const time = clockIn(s, now, past), long = lengths(time.left.replace(/ +/g, ' '));
  // the numbers of a length of time count too ("twenty" and "twenty minutes" are the same answer to "how many minutes?"), those of a clock do not
  const counted = time.plain.replace(/\u0004./gu, ' ').replace(/\bhalf (?:an )?hour\b/g, '0.5 h').replace(/\ban hour and (?:a )?half\b/g, '1.5 h').replace(/\bhalf\b(?! *\d)|(?<!\d *)半/g, ' 0.5 ');
  const found = [...counted.matchAll(new RegExp(`(?<![\\d.\\p{Script=Latin}])${N}`, 'gu'))], numbers = found.map((m) => Number(m[0])), units = found.map((m) => unitAfter(counted.slice(m.index + m[0].length)));
  // the price in it: what stands with a currency; else "twenty two fifty" is 22.50, and of several numbers it is the last one ("2 coffees 6")
  const last = numbers.at(-1), cents = found.length > 1 && last > 9 && last < 100 && Number.isInteger(last) && Number.isInteger(numbers.at(-2)) && !units.at(-1) && counted.slice(found.at(-2).index + found.at(-2)[0].length, found.at(-1).index) === ' ';
  const priced = numbers.filter((_, i) => !COUNTS.test(units[i]));
  const money = units.includes('money') ? numbers[units.indexOf('money')] : cents ? round(numbers.at(-2) + last / 100) : priced.at(-1) ?? null;
  let words = long.left.replace(/\u0003/g, ' ').replace(new RegExp(`(?<![\\d.\\p{Script=Latin}])${N} *(?:%|(?:percent|kg|kilos?|km|pieces?|times)\\b|[个個只件箱盒瓶杯包袋张張本份条條斤次组組页頁位字米]|公斤|公里)?`, 'gu'), ' ').replace(new RegExp(`(?<![\\p{L}])(?:euros?|dollars?|pounds?|bucks|quid|cents?|yuan)(?![\\p{L}])|[€$£¥]|块钱|塊錢|(?<=^|\\s)[块塊元]`, 'gu'), ' ')
    .replace(/\u0004(.)/gu, (_, c) => days[c.charCodeAt(0) - 0xe000]).replace(/(?:嗯|呃)+[，,]?/g, '').replace(/\bhalf(?: a| an)?(?: kilo| pound)?\b/g, ' ');
  words = words.replace(/\s+/g, ' ').replace(/ (?=[,.!?，。！？、])/g, '').replace(/(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])/g, '');
  for (let was = ''; was !== words;) { was = words; words = words.replace(/^[\s,.;:!?，。、；：！？-]+|[\s,.;:!?，。、；：！？-]+$/g, '').replace(EMPTY, ''); }
  // "Priya by Friday" is about Priya
  words = words.replace(new RegExp(`\\s*\\b(?:by|on|before|until|till) +(?:next |last )?(?:${WEEK.join('|')}|tomorrow|today)\\b`, 'gi'), '').trim();
  words = words.replace(/[\p{L}']+/gu, (w) => names.get(w) ?? w);
  return { numbers, units, money, minutes: long.minutes, times: time.times, day, words, instead };
}

// Words that say nothing about which entry is meant
const PLAIN = new Set('a an the my our your i we you he she they it is are was were did do does have has had put where what which who when how and or to of in on at for with from about yes no said says came back done that this one please um uh'.split(' '));
const keys = (s) => {
  const t = english(String(s ?? '').normalize('NFKC').toLowerCase().replace(/[’‘']s?\b/g, '')).replace(/[我你他她]的|[的呢吗嗎]/g, ' '), zh = t.match(/[\u3400-\u9fff]+/g) ?? [];
  return new Set([...(t.match(/[^\s\p{P}\p{S}\u3400-\u9fff]+/gu) ?? []).filter((w) => !PLAIN.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)),
    ...zh.flatMap((r) => (r.length < 2 ? [r] : [...r].slice(1).map((c, i) => [...r][i] + c)))]);
};
/** Which of the kept names a sentence means: g.find('Okafor said yes', ['Dr Okafor surgery', 'Henderson bathroom']) is 0.
 *  -1: none, or two fit equally well. */
export function find(said, names) {
  const wanted = keys(said), plain = (s) => String(s ?? '').normalize('NFKC').toLowerCase().trim();
  const list = (Array.isArray(names) ? names : []).map(plain), exact = list.indexOf(plain(said));
  if (exact >= 0) return exact;
  const score = list.map((n) => { const mine = keys(n), hit = [...mine].filter((k) => wanted.has(k)).length; const one = [...n].length === 1 && /[\u3400-\u9fff]/.test(n) && String(said).includes(n) ? 1 : 0;
    return hit + one ? hit + one + (hit + one) / Math.max(1, mine.size) : 0; });
  const best = Math.max(0, ...score);
  return best && score.indexOf(best) === score.lastIndexOf(best) ? score.indexOf(best) : -1;
}
